CREATE OR REPLACE FUNCTION public.current_aal_is_2()
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  SELECT COALESCE(
    NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'aal' = 'aal2',
    false
  );
$function$
