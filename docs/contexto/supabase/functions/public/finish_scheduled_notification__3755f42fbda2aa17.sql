CREATE OR REPLACE FUNCTION public.finish_scheduled_notification(p_id uuid, p_lease_token uuid, p_outcome text, p_error_code text DEFAULT NULL::text, p_provider_response jsonb DEFAULT NULL::jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_outcome IS NULL OR p_outcome NOT IN ('sent', 'retry', 'uncertain', 'failed') THEN
    RAISE EXCEPTION 'Resultado de entrega invalido.' USING ERRCODE = '22023';
  END IF;
  IF p_error_code IS NOT NULL AND p_error_code !~ '^[a-z0-9_]{1,80}$' THEN
    RAISE EXCEPTION 'Codigo de erro invalido.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.scheduled_notifications
    SET status = CASE
          WHEN p_outcome = 'retry' THEN 'failed'
          ELSE p_outcome
        END,
        scheduled_for = CASE
          WHEN p_outcome = 'retry'
            THEN now() + make_interval(secs => LEAST(900, 30 * power(2, GREATEST(COALESCE(retry_count, 1) - 1, 0)))::integer)
          ELSE scheduled_for
        END,
        -- 'failed' e definitivo: esgota as tentativas para o claim nao reenviar.
        retry_count = CASE
          WHEN p_outcome = 'failed' THEN GREATEST(COALESCE(retry_count, 0), 5)
          ELSE retry_count
        END,
        error_code = p_error_code,
        error_message = CASE WHEN p_outcome = 'sent' THEN NULL ELSE error_message END,
        provider_response = p_provider_response,
        lease_token = NULL,
        lease_expires_at = NULL,
        updated_at = clock_timestamp()
  WHERE id = p_id
    AND status = 'sending'
    AND lease_token = p_lease_token
    AND lease_expires_at > clock_timestamp();

  RETURN FOUND;
END;
$function$
