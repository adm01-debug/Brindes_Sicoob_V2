CREATE OR REPLACE FUNCTION public.process_export_queue_v3()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  RAISE EXCEPTION
    'process_export_queue_v3 foi desativada (DB-34): nao gera arquivo. Use a edge process-batch-export.'
    USING ERRCODE = 'feature_not_supported';
END;
$function$
