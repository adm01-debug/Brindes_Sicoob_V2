-- DB-10: numeracao anual de orcamento a prova de concorrencia.
--
-- Estado encontrado: a funcao vigente (20260320171208) calcula o proximo numero
-- com MAX(quote_number)+1 sem trava. Dois INSERTs concorrentes leem o mesmo MAX
-- e recebem o MESMO numero. Nao ha indice unico em quotes.quote_number, entao o
-- banco aceita a duplicata em silencio -- justamente o dado que precisa ser
-- unico para o cliente e para o faturamento.
--
-- Pior: aquela migration criou `trigger_generate_quote_number` sem remover o
-- `set_quote_number` da 20260219133353. Os dois disparam no mesmo INSERT, na
-- ordem alfabetica dos nomes -- `set_quote_number` grava um numero e
-- `trigger_generate_quote_number` sobrescreve com outro, queimando uma posicao
-- do contador a cada orcamento.
--
-- Correcao: um unico trigger, incremento atomico no contador
-- (`UPDATE ... RETURNING` tranca a linha do ano, um INSERT por vez), e indice
-- unico em quote_number para que uma regressao falhe alto em vez de gerar
-- numero repetido.

-- 1. Um so trigger.
DROP TRIGGER IF EXISTS set_quote_number ON public.quotes;
DROP TRIGGER IF EXISTS trigger_generate_quote_number ON public.quotes;

-- 2. Tabela do contador. Precisa existir ANTES da funcao ser usada: sem ela
-- o primeiro INSERT em quotes falha com "relation does not exist".
CREATE TABLE IF NOT EXISTS public.quote_number_counters (
  year        integer PRIMARY KEY,
  last_number integer NOT NULL DEFAULT 10000,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.quote_number_counters IS
'DB-10: contador anual de numero de orcamento. Uma linha por ano; o UPDATE ... RETURNING tranca a linha e serializa os INSERTs concorrentes.';

-- Regra de linha e sem acesso de anon: e tabela de servico, so a funcao
-- SECURITY DEFINER escreve nela. O dono da funcao (postgres) continua com acesso.
ALTER TABLE public.quote_number_counters ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.quote_number_counters FROM PUBLIC;
REVOKE ALL ON public.quote_number_counters FROM anon;
REVOKE ALL ON public.quote_number_counters FROM authenticated;
GRANT ALL ON public.quote_number_counters TO service_role;

-- 2. Uma so funcao, com incremento atomico.
CREATE OR REPLACE FUNCTION public.generate_quote_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_year integer;
  v_year_short text;
  v_next integer;
BEGIN
  IF NEW.quote_number IS NOT NULL AND NEW.quote_number <> '' THEN
    RETURN NEW;
  END IF;

  v_year := EXTRACT(YEAR FROM now())::integer;
  v_year_short := to_char(now(), 'YY');

  -- Semeia o ano novo com o maior numero ja emitido, para que uma base antiga
  -- (ou um numero digitado a mao) nao volte a colidir depois do deploy.
  INSERT INTO public.quote_number_counters (year, last_number)
  VALUES (
    v_year,
    COALESCE((
      SELECT MAX(split_part(q.quote_number, '/', 1)::integer)
      FROM public.quotes q
      WHERE q.quote_number LIKE '%/' || v_year_short
        AND split_part(q.quote_number, '/', 1) ~ '^[0-9]+$'
    ), 10000)
  )
  ON CONFLICT (year) DO NOTHING;

  -- Atomico: a linha do ano fica trancada ate o fim da transacao, entao dois
  -- INSERTs simultaneos recebem numeros distintos, e o rollback devolve a
  -- posicao (diferente de uma SEQUENCE, que vaza numero ao abortar).
  UPDATE public.quote_number_counters
  SET last_number = last_number + 1
  WHERE year = v_year
  RETURNING last_number INTO v_next;

  NEW.quote_number := v_next::text || '/' || v_year_short;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER set_quote_number
  BEFORE INSERT ON public.quotes
  FOR EACH ROW
  WHEN (NEW.quote_number IS NULL OR NEW.quote_number = '')
  EXECUTE FUNCTION public.generate_quote_number();

-- 3. O banco passa a recusar numero repetido.
-- Verificado antes de criar: quotes tem 0 linhas em producao (23/12/2026),
-- portanto nao ha duplicata pre-existente a resolver.
CREATE UNIQUE INDEX IF NOT EXISTS quotes_quote_number_key
  ON public.quotes (quote_number)
  WHERE quote_number IS NOT NULL AND quote_number <> '';

COMMENT ON INDEX public.quotes_quote_number_key IS
'DB-10: numero de orcamento e unico. Sem este indice a numeracao concorrente gerava duplicata em silencio.';

COMMENT ON FUNCTION public.generate_quote_number() IS
'DB-10: gera N/AA via contador atomico por ano (quote_number_counters). Nao usar MAX()+1: dois INSERTs concorrentes recebem o mesmo numero.';
