CREATE OR REPLACE FUNCTION public.tg_quote_inherit_seller_scope()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_profile public.profiles%ROWTYPE;
BEGIN
  IF NEW.pa_id IS NOT NULL AND NEW.singular_id IS NOT NULL THEN
    RETURN NEW;
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles AS profile
  WHERE profile.user_id = NEW.seller_id
    AND profile.is_active IS TRUE
    AND profile.deleted_at IS NULL;

  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  NEW.pa_id := COALESCE(NEW.pa_id, v_profile.pa_id);
  NEW.singular_id := COALESCE(NEW.singular_id, v_profile.singular_id);
  RETURN NEW;
END;
$function$
