CREATE OR REPLACE FUNCTION public.sicoob_order_incident_before_write()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  IF NEW.protocol IS NULL THEN
    NEW.protocol := 'SIC-OC-' || to_char(now(), 'YYYY') || '-' ||
      lpad(nextval('public.sicoob_order_incident_seq')::text, 5, '0');
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$function$
