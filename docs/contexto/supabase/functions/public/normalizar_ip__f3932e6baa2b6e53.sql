CREATE OR REPLACE FUNCTION public.normalizar_ip(_ip text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  SELECT CASE
    WHEN _ip IS NULL OR btrim(_ip) = '' THEN NULL
    WHEN _ip LIKE '::ffff:%' THEN NULLIF(split_part(btrim(_ip), ':', 4), '')
    ELSE btrim(_ip)
  END
$function$
