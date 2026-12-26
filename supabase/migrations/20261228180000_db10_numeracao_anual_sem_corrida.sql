-- DB-10: numeracao anual do orcamento a prova de concorrencia.
--
-- Antes: `generate_quote_number` fazia MAX(numero)/+1 sem trava nenhuma. Dois
-- vendedores gravando no mesmo segundo liam o mesmo maximo e recebiam o mesmo
-- numero — e nao havia indice unico para barrar, entao o banco aceitava a
-- duplicata. Em pico, o numero do orcamento (que vai para o cliente e para a
-- proposta) deixava de ser identificador.
--
-- Agora: a leitura do proximo numero acontece dentro de uma trava por ano
-- (`pg_advisory_xact_lock`), entao a segunda transacao espera a primeira
-- commitar e enxerga o numero ja gravado. O indice unico abaixo e a garantia
-- final: mesmo que alguem grave `quote_number` por fora, o banco recusa repetir.

CREATE OR REPLACE FUNCTION public.generate_quote_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  year_short text;
  max_num integer;
  new_number text;
BEGIN
  year_short := to_char(now(), 'YY');

  -- A trava e por ANO e vale ate o fim da transacao: serializa so quem esta
  -- gerando numero do mesmo exercicio, sem travar o resto da tabela.
  -- `pg_advisory_xact_lock` aceita uma chave bigint; o offset evita colidir
  -- com outras travas do sistema que usam numeros baixos.
  PERFORM pg_advisory_xact_lock(hashtextextended('quote_number:' || year_short, 0));

  SELECT COALESCE(MAX(
    CASE WHEN split_part(quote_number, '/', 1) ~ '^\d+$'
         THEN split_part(quote_number, '/', 1)::integer
         ELSE 0 END
  ), 10000)
  INTO max_num
  FROM public.quotes
  WHERE quote_number LIKE '%/' || year_short;

  new_number := (max_num + 1)::text || '/' || year_short;

  IF NEW.quote_number IS NULL OR NEW.quote_number = '' THEN
    NEW.quote_number := new_number;
  END IF;

  RETURN NEW;
END;
$$;

-- Garantia final contra duplicidade. Orcamentos na lixeira entram: o numero
-- continua reservado e nao pode ser reaproveitado por outro registro.
-- Indice parcial em linhas nao vazias: a coluna tem DEFAULT '' e linhas antigas
-- de importacao podem nao ter numero.
CREATE UNIQUE INDEX IF NOT EXISTS uq_quotes_quote_number_nao_vazio
  ON public.quotes (quote_number)
  WHERE quote_number IS NOT NULL AND btrim(quote_number) <> '';

COMMENT ON FUNCTION public.generate_quote_number() IS
  'DB-10: numero anual <seq>/<AA>; serializado por advisory lock e protegido pelo indice unico uq_quotes_quote_number_nao_vazio.';