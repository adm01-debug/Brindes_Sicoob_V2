-- Desfazer de 20261227120000_db10_numeracao_orcamento_atomica.sql (DB-10).
-- Volta ao estado anterior: funcao MAX()+1, dois triggers (set_quote_number e
-- trigger_generate_quote_number, um do 20260219133353 e outro do 20260320171208),
-- sem indice unico em quote_number e sem a tabela quote_number_counters.
--
-- Ordem: soltar o trigger novo, restaurar a funcao antiga, recriar o trigger
-- antigo, remover o indice e por fim a tabela do contador (so se estiver vazia).
\set ON_ERROR_STOP on
BEGIN;

DROP TRIGGER IF EXISTS "set_quote_number" ON public.quotes;

CREATE OR REPLACE FUNCTION public.generate_quote_number()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  year_short text;
  max_num integer;
  new_number text;
BEGIN
  year_short := to_char(now(), 'YY');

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
$function$;

DROP TRIGGER IF EXISTS "trigger_generate_quote_number" ON public.quotes;
CREATE TRIGGER trigger_generate_quote_number
  BEFORE INSERT ON public.quotes
  FOR EACH ROW
  EXECUTE FUNCTION public.generate_quote_number();

DROP INDEX IF EXISTS public.quotes_quote_number_key;

-- Guarda: nao apagar o contador se ele tiver linha (numero ja emitido pelo contador).
-- A tabela so nasce no primeiro INSERT (a funcao a cria), entao a ausencia e
-- estado normal. Se existir, so apaga vazia.
DO $$
BEGIN
  IF to_regclass('public.quote_number_counters') IS NULL THEN
    RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM public.quote_number_counters) THEN
    RAISE EXCEPTION 'DB-10 desfazer: quote_number_counters tem linhas; numero ja emitido pelo contador atomico. Nao apagar.';
  END IF;
  DROP TABLE IF EXISTS public.quote_number_counters;
END $$;

COMMIT;
