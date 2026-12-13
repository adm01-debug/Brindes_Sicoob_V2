-- EDG-12 (fatia final): cor por vendedor no CRM e reenvio automatico quando o n8n falha.
--
-- Causa (medido em 11/12/2026, origin/main):
--   * seller_bitrix_map (20261209180000) resolve o responsavel no Bitrix mas nao
--     tem cor nenhuma: sync-quote-bitrix/index.ts nunca manda `seller_color`;
--   * quotes nao tem nenhuma coluna de rastreio de falha de sync (so
--     synced_to_bitrix/synced_at/bitrix_quote_id/bitrix_deal_id, so sucesso);
--   * a migration 20261209180000 registrou explicitamente "o reenvio e manual
--     (botao no orcamento)" -- decisao valida na epoca, mas o reenvio automatico
--     ficou para depois. indice-lacunas.csv (EDG-12) continua PARCIAL por isso.
--
-- Esta migration NAO muda o fluxo manual existente (botao continua funcionando
-- igual); ela soma: (1) cor por vendedor no payload do n8n, (2) rastreio de
-- falha com backoff exponencial e (3) as RPCs que o cron/edge de retry usam.
-- O despacho do cron e a edge `retry-quote-bitrix-sync` entram em migration
-- separada (mesmo padrao do EDG-10: so cron+SQL aqui no banco de producao,
-- Edge Function via workflow do GitHub).

-- ── 1. Cor por vendedor ──────────────────────────────────────────────────
ALTER TABLE public.seller_bitrix_map
  ADD COLUMN IF NOT EXISTS color_hex text
    CHECK (color_hex IS NULL OR color_hex ~ '^#[0-9A-Fa-f]{6}$');

COMMENT ON COLUMN public.seller_bitrix_map.color_hex IS
'EDG-12: cor (hex, ex: #1E90FF) do vendedor; sync-quote-bitrix manda como payload.seller_color para o n8n aplicar no responsavel no Bitrix24. NULL = sem cor definida, payload nao inclui o campo.';

-- ── 2. Rastreio de sincronizacao com falha (para o reenvio automatico) ───
ALTER TABLE public.quotes
  ADD COLUMN IF NOT EXISTS bitrix_sync_status text NOT NULL DEFAULT 'pending'
    CHECK (bitrix_sync_status IN ('pending', 'synced', 'failed')),
  ADD COLUMN IF NOT EXISTS bitrix_sync_attempts integer NOT NULL DEFAULT 0
    CHECK (bitrix_sync_attempts >= 0),
  ADD COLUMN IF NOT EXISTS bitrix_sync_last_error text,
  ADD COLUMN IF NOT EXISTS bitrix_sync_next_retry_at timestamptz;

COMMENT ON COLUMN public.quotes.bitrix_sync_status IS
'EDG-12: pending = nunca sincronizado ou sincronizacao manual em andamento; synced = ultima tentativa teve sucesso; failed = n8n recusou ou circuito aberto, aguardando reenvio automatico (ver bitrix_sync_next_retry_at).';
COMMENT ON COLUMN public.quotes.bitrix_sync_next_retry_at IS
'EDG-12: proxima tentativa automatica (backoff 2^tentativas min, teto 180min). NULL com status failed = esgotou as 8 tentativas, exige reenvio manual pelo vendedor.';

-- Consulta do cron/retry: so falhas vencidas, orcamento vivo.
CREATE INDEX IF NOT EXISTS idx_quotes_bitrix_sync_retry
  ON public.quotes (bitrix_sync_next_retry_at)
  WHERE bitrix_sync_status = 'failed' AND deleted_at IS NULL;

-- ── 3. record_quote_bitrix_sync (sucesso): agora tambem limpa o rastreio de falha ──
CREATE OR REPLACE FUNCTION public.record_quote_bitrix_sync(
  p_quote_id uuid,
  p_bitrix_quote_id text DEFAULT NULL,
  p_bitrix_deal_id text DEFAULT NULL
)
RETURNS TABLE(
  quote_id uuid,
  bitrix_quote_id text,
  bitrix_deal_id text,
  synced_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_previous_governance text := current_setting('app.quote_governance_write', true);
  v_previous_sync text := current_setting('app.quote_sync_metadata', true);
  v_result record;
BEGIN
  IF p_quote_id IS NULL
     OR length(COALESCE(p_bitrix_quote_id, '')) > 200
     OR length(COALESCE(p_bitrix_deal_id, '')) > 200 THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'Metadados de sincronização com Bitrix inválidos.';
  END IF;

  PERFORM set_config('app.quote_governance_write', 'true', true);
  PERFORM set_config('app.quote_sync_metadata', 'true', true);
  BEGIN
    UPDATE public.quotes AS quote
    SET synced_to_bitrix = true,
        synced_at = clock_timestamp(),
        bitrix_quote_id = COALESCE(NULLIF(btrim(p_bitrix_quote_id), ''), quote.bitrix_quote_id),
        bitrix_deal_id = COALESCE(NULLIF(btrim(p_bitrix_deal_id), ''), quote.bitrix_deal_id),
        bitrix_sync_status = 'synced',
        bitrix_sync_attempts = 0,
        bitrix_sync_last_error = NULL,
        bitrix_sync_next_retry_at = NULL
    WHERE quote.id = p_quote_id
      AND quote.deleted_at IS NULL
    RETURNING quote.id, quote.bitrix_quote_id, quote.bitrix_deal_id, quote.synced_at
      INTO v_result;

    IF NOT FOUND THEN
      RAISE EXCEPTION USING
        ERRCODE = 'P0002',
        MESSAGE = 'Orçamento indisponível para registrar sincronização com Bitrix.';
    END IF;
  EXCEPTION WHEN OTHERS THEN
    PERFORM set_config('app.quote_sync_metadata', COALESCE(v_previous_sync, ''), true);
    PERFORM set_config('app.quote_governance_write', COALESCE(v_previous_governance, ''), true);
    RAISE;
  END;
  PERFORM set_config('app.quote_sync_metadata', COALESCE(v_previous_sync, ''), true);
  PERFORM set_config('app.quote_governance_write', COALESCE(v_previous_governance, ''), true);

  RETURN QUERY SELECT
    v_result.id::uuid,
    v_result.bitrix_quote_id::text,
    v_result.bitrix_deal_id::text,
    v_result.synced_at::timestamptz;
END;
$function$;
REVOKE ALL ON FUNCTION public.record_quote_bitrix_sync(uuid, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_quote_bitrix_sync(uuid, text, text)
  TO service_role;

-- ── 4. record_quote_bitrix_sync_failure: grava a falha e agenda o proximo reenvio ──
CREATE OR REPLACE FUNCTION public.record_quote_bitrix_sync_failure(
  p_quote_id uuid,
  p_error text DEFAULT NULL
)
RETURNS TABLE(
  quote_id uuid,
  bitrix_sync_status text,
  bitrix_sync_attempts integer,
  bitrix_sync_next_retry_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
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
$function$;
REVOKE ALL ON FUNCTION public.record_quote_bitrix_sync_failure(uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_quote_bitrix_sync_failure(uuid, text)
  TO service_role;

COMMENT ON FUNCTION public.record_quote_bitrix_sync_failure(uuid, text) IS
'EDG-12: registra falha de sync-quote-bitrix (n8n recusou ou circuito aberto) e agenda o proximo reenvio automatico com backoff exponencial (teto 8 tentativas).';

-- ── 5. list_quotes_due_for_bitrix_retry: fila que a edge de retry consome ──
CREATE OR REPLACE FUNCTION public.list_quotes_due_for_bitrix_retry(p_limit integer DEFAULT 20)
RETURNS TABLE(quote_id uuid)
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, public
STABLE
AS $function$
  SELECT quote.id
  FROM public.quotes AS quote
  WHERE quote.bitrix_sync_status = 'failed'
    AND quote.bitrix_sync_next_retry_at IS NOT NULL
    AND quote.bitrix_sync_next_retry_at <= now()
    AND quote.deleted_at IS NULL
  ORDER BY quote.bitrix_sync_next_retry_at ASC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 20), 1), 50);
$function$;
REVOKE ALL ON FUNCTION public.list_quotes_due_for_bitrix_retry(integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_quotes_due_for_bitrix_retry(integer)
  TO service_role;

COMMENT ON FUNCTION public.list_quotes_due_for_bitrix_retry(integer) IS
'EDG-12: orcamentos com sync falhado e proxima tentativa vencida; consumida pela edge retry-quote-bitrix-sync (cron).';

DO $assert$
BEGIN
  IF has_function_privilege('authenticated', 'public.record_quote_bitrix_sync_failure(uuid, text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'record_quote_bitrix_sync_failure executavel por authenticated';
  END IF;
  IF has_function_privilege('authenticated', 'public.list_quotes_due_for_bitrix_retry(integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'list_quotes_due_for_bitrix_retry executavel por authenticated';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.record_quote_bitrix_sync_failure(uuid, text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'record_quote_bitrix_sync_failure sem EXECUTE para service_role';
  END IF;
END
$assert$;

-- =====================================================
-- Down (reversao)
-- =====================================================
--   DROP FUNCTION public.list_quotes_due_for_bitrix_retry(integer);
--   DROP FUNCTION public.record_quote_bitrix_sync_failure(uuid, text);
--   DROP INDEX public.idx_quotes_bitrix_sync_retry;
--   ALTER TABLE public.quotes
--     DROP COLUMN bitrix_sync_status,
--     DROP COLUMN bitrix_sync_attempts,
--     DROP COLUMN bitrix_sync_last_error,
--     DROP COLUMN bitrix_sync_next_retry_at;
--   ALTER TABLE public.seller_bitrix_map DROP COLUMN color_hex;
--   -- record_quote_bitrix_sync volta a versao anterior (20261013120512).
