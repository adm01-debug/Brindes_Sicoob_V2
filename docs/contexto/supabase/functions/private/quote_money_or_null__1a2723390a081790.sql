CREATE OR REPLACE FUNCTION private.quote_money_or_null(p_value text)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog'
AS $function$
  SELECT CASE
    WHEN p_value ~ '^\s*-?[0-9]+(\.[0-9]+)?\s*$'
      THEN round(trim(p_value)::numeric, 2)
  END
$function$
