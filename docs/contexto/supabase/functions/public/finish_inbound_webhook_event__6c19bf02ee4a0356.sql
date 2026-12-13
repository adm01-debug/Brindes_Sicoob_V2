CREATE OR REPLACE FUNCTION public.finish_inbound_webhook_event(p_event_id uuid, p_outcome text, p_handler text DEFAULT NULL::text, p_error text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_status text;
BEGIN
  IF p_outcome NOT IN ('handled', 'skipped', 'failed') THEN
    RAISE EXCEPTION 'Resultado inválido para evento de entrada: %', p_outcome
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.inbound_webhook_events e
     SET handler_status = p_outcome,
         handler = COALESCE(p_handler, e.handler),
         handler_error = CASE WHEN p_outcome = 'failed'
                              THEN COALESCE(NULLIF(p_error, ''), 'falha_desconhecida')
                              ELSE NULL END,
         handler_processed_at = CASE WHEN p_outcome = 'failed' THEN NULL ELSE now() END,
         handler_leased_until = NULL,
         handler_next_attempt_at = CASE WHEN p_outcome = 'failed'
                                        THEN now() + make_interval(secs => LEAST(3600, (60 * power(2, GREATEST(0, e.handler_attempts - 1)))::int))
                                        ELSE now() END
   WHERE e.id = p_event_id
     AND e.handler_status = 'pending'
  RETURNING e.handler_status INTO v_status;

  RETURN v_status;
END;
$function$
