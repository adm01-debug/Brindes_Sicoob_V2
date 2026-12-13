CREATE OR REPLACE FUNCTION public.record_quote_bitrix_sync_failure(p_quote_id uuid, p_error text DEFAULT NULL::text)
 RETURNS TABLE(quote_id uuid, bitrix_sync_status text, bitrix_sync_attempts integer, bitrix_sync_next_retry_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_previous_governance text := current_setting('app.quote_governance_write', true);
  v_previous_sync text := current_setting('app.quote_sync_metadata', true);
  v_result record;
  v_attempts integer;
  v_backoff_minutes integer;
  v_max_attempts constant integer := 8;
BEGIN
  IF p_quote_id IS NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'Metadados de falha de sincronização com Bitrix inválidos.';
  END IF;

  PERFORM set_config('app.quote_governance_write', 'true', true);
  PERFORM set_config('app.quote_sync_metadata', 'true', true);
  BEGIN
    SELECT quote.bitrix_sync_attempts + 1 INTO v_attempts
    FROM public.quotes AS quote
    WHERE quote.id = p_quote_id
      AND quote.deleted_at IS NULL;

    IF v_attempts IS NULL THEN
      RAISE EXCEPTION USING
        ERRCODE = 'P0002',
        MESSAGE = 'Orçamento indisponível para registrar falha de sincronização com Bitrix.';
    END IF;

    v_backoff_minutes := LEAST(2 ^ v_attempts, 180)::integer;

    UPDATE public.quotes AS quote
    SET bitrix_sync_status = 'failed',
        bitrix_sync_attempts = v_attempts,
        bitrix_sync_last_error = NULLIF(left(btrim(COALESCE(p_error, '')), 500), ''),
        bitrix_sync_next_retry_at = CASE
          WHEN v_attempts >= v_max_attempts THEN NULL
          ELSE clock_timestamp() + make_interval(mins => v_backoff_minutes)
        END
    WHERE quote.id = p_quote_id
      AND quote.deleted_at IS NULL
    RETURNING quote.id, quote.bitrix_sync_status, quote.bitrix_sync_attempts, quote.bitrix_sync_next_retry_at
      INTO v_result;
  EXCEPTION WHEN OTHERS THEN
    PERFORM set_config('app.quote_sync_metadata', COALESCE(v_previous_sync, ''), true);
    PERFORM set_config('app.quote_governance_write', COALESCE(v_previous_governance, ''), true);
    RAISE;
  END;
  PERFORM set_config('app.quote_sync_metadata', COALESCE(v_previous_sync, ''), true);
  PERFORM set_config('app.quote_governance_write', COALESCE(v_previous_governance, ''), true);

  RETURN QUERY SELECT
    v_result.id::uuid,
    v_result.bitrix_sync_status::text,
    v_result.bitrix_sync_attempts::integer,
    v_result.bitrix_sync_next_retry_at::timestamptz;
END;
$function$
