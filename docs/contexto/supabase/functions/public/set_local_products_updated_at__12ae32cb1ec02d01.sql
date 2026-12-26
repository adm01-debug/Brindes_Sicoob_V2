CREATE OR REPLACE FUNCTION public.set_local_products_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  NEW.updated_at := now();
  -- Autoria fixa: a policy de UPDATE nao amarra created_by, entao o trigger preserva.
  NEW.created_by := OLD.created_by;
  IF NEW.sale_price IS DISTINCT FROM OLD.sale_price THEN
    NEW.price_updated_at := now();
  END IF;
  RETURN NEW;
END
$function$
