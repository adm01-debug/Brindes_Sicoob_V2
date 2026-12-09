CREATE OR REPLACE FUNCTION public.claim_scheduled_notification()
 RETURNS SETOF scheduled_notifications
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_id uuid;
BEGIN
  UPDATE public.scheduled_notifications
    SET status = 'uncertain', error_code = 'lease_expirado', lease_token = NULL,
        lease_expires_at = NULL, updated_at = clock_timestamp()
  WHERE status = 'sending' AND lease_expires_at <= clock_timestamp();

  SELECT id INTO v_id
  FROM public.scheduled_notifications
  WHERE status IN ('scheduled', 'failed')
    AND scheduled_for <= now()
    AND COALESCE(retry_count, 0) < 5
  ORDER BY scheduled_for, id
  FOR UPDATE SKIP LOCKED
  LIMIT 1;

  IF v_id IS NULL THEN RETURN; END IF;

  RETURN QUERY
  UPDATE public.scheduled_notifications
    SET status = 'sending',
        retry_count = COALESCE(retry_count, 0) + 1,
        last_attempt = clock_timestamp(),
        lease_token = gen_random_uuid(),
        lease_expires_at = clock_timestamp() + interval '60 seconds',
        updated_at = clock_timestamp()
  WHERE id = v_id
  RETURNING *;
END;
$function$
