CREATE OR REPLACE FUNCTION public.inbound_webhook_events_status_do_handler()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  IF NEW.handler_status IS NULL THEN
    IF NEW.processed THEN
      NEW.handler_status := 'pending';
    ELSE
      NEW.handler_status := 'skipped';
      NEW.handler_processed_at := COALESCE(NEW.handler_processed_at, now());
      NEW.handler_error := COALESCE(NEW.handler_error, NULLIF(NEW.error, ''), 'evento_recusado');
    END IF;
  END IF;
  RETURN NEW;
END;
$function$
