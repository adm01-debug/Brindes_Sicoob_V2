CREATE OR REPLACE FUNCTION public.run_error_monitor_now()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  IF public.is_dev(auth.uid()) IS NOT TRUE THEN
    RAISE EXCEPTION 'apenas o papel dev pode disparar a verificacao' USING ERRCODE = '42501';
  END IF;

  RETURN public.record_error_monitor_run('manual', auth.uid());
END
$function$
