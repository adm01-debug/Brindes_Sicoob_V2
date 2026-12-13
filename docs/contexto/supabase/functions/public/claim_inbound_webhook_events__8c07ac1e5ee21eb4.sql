CREATE OR REPLACE FUNCTION public.claim_inbound_webhook_events(p_limit integer DEFAULT 20, p_lease_seconds integer DEFAULT 120, p_max_attempts integer DEFAULT 5)
 RETURNS TABLE(id uuid, endpoint_id uuid, event_type text, payload jsonb, source_system text, handler_attempts integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  RETURN QUERY
  WITH alvo AS (
    SELECT e.id
    FROM public.inbound_webhook_events e
    WHERE e.handler_status IN ('pending', 'failed')
      AND e.handler_attempts < GREATEST(1, COALESCE(p_max_attempts, 5))
      AND e.handler_next_attempt_at <= now()
      AND (e.handler_leased_until IS NULL OR e.handler_leased_until < now())
    ORDER BY e.handler_next_attempt_at
    LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 20), 100))
    FOR UPDATE SKIP LOCKED
  ), claimed AS (
    UPDATE public.inbound_webhook_events e
       SET handler_leased_until = now() + make_interval(secs => GREATEST(30, COALESCE(p_lease_seconds, 120))),
           handler_attempts = e.handler_attempts + 1,
           handler_status = 'pending'
      FROM alvo
     WHERE e.id = alvo.id
    RETURNING e.id, e.endpoint_id, e.event_type, e.payload, e.handler_attempts
  )
  SELECT c.id, c.endpoint_id, c.event_type, c.payload, ep.source_system, c.handler_attempts
  FROM claimed c
  LEFT JOIN public.inbound_webhook_endpoints ep ON ep.id = c.endpoint_id;
END;
$function$
