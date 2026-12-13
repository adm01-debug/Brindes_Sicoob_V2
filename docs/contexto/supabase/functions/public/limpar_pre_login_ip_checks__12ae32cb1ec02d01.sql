CREATE OR REPLACE FUNCTION public.limpar_pre_login_ip_checks()
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  DELETE FROM public.pre_login_ip_checks WHERE checked_at < now() - interval '1 hour';
$function$
