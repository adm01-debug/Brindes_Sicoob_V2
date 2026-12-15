CREATE OR REPLACE FUNCTION public.quote_tax_list(p_quote jsonb, p_key text)
 RETURNS text[]
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_value jsonb := p_quote -> p_key;
  v_list text[];
BEGIN
  IF v_value IS NULL OR jsonb_typeof(v_value) = 'null' THEN
    RETURN '{}'::text[];
  END IF;
  IF jsonb_typeof(v_value) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION USING ERRCODE = '22023',
      MESSAGE = format('A lista de tributos (%s) precisa ser uma lista.', p_key);
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_value) AS entry
    WHERE jsonb_typeof(entry) IS DISTINCT FROM 'string'
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '22023',
      MESSAGE = format('Cada tributo de %s precisa ser texto.', p_key);
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements_text(v_value) AS entry
    WHERE length(btrim(entry)) > 64
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '22023',
      MESSAGE = format('O nome do tributo em %s passa de 64 caracteres.', p_key);
  END IF;
  SELECT COALESCE(array_agg(DISTINCT btrim(entry)), '{}'::text[])
    INTO v_list
    FROM jsonb_array_elements_text(v_value) AS entry
   WHERE btrim(entry) <> '';
  RETURN v_list;
END;
$function$
