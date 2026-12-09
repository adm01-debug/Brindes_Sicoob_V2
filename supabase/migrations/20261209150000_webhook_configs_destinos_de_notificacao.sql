-- Órfãs `webhook_configs` e `webhook_logs` (Hub de Notificações, migration 003).
--
-- Medido em 09/12/2026 no banco oficial: as duas têm 0 linhas, nenhum leitor e
-- nenhum escritor. `webhook_configs` estava travada por uma policy RESTRICTIVE
-- `deny_non_service_role` (USING false) e guardava o segredo em texto puro na
-- coluna `secret`. `webhook_logs` tinha só uma policy de leitura por
-- `user_roles IN ('admin','dev')` (checagem direta de papel).
--
-- Esta migration liga o banco ao painel "Notificações" de /admin/conexoes e ao
-- `webhook-dispatcher`:
--   1. segredo por referência (`secret_ref`, resolvido em integration_credentials
--      pelo dispatcher), como `outbound_webhooks`; a coluna legada `secret` perde
--      qualquer leitura/escrita pela API (GRANT por coluna, sem `secret`);
--   2. a policy deny-all sai e entram policies com helper semântico:
--      leitura `can_view_connections()`, escrita `can_manage_connections()`;
--      não existe acesso "do dono": destino é cadastrado por quem gere conexões
--      e recebe eventos do sistema, então um usuário comum nunca pode apontar
--      um destino próprio;
--   3. limites no banco (URL https, tentativas 0..10, espera 10..3600 s, no
--      máximo 30 destinos), contadores de falha seguida e auto-desativação, estes
--      atualizados de forma atômica pela função `registrar_entrega_webhook_config`;
--   4. `webhook_logs` só lê quem vê conexões; quem grava é o service_role (edge);
--   5. `cleanup_webhook_logs()` (cron `cleanup-webhook-logs`, 03:50) passa a
--      apagar também `webhook_logs` com mais de 90 dias.
--
-- Sem cron novo, sem DROP, sem dado a migrar (as duas tabelas estão vazias).

ALTER TABLE public.webhook_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_logs ENABLE ROW LEVEL SECURITY;

-- 1) Colunas novas -----------------------------------------------------------
ALTER TABLE public.webhook_configs
  ADD COLUMN IF NOT EXISTS secret_ref text,
  ADD COLUMN IF NOT EXISTS consecutive_failures integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS auto_disabled_at timestamptz,
  ADD COLUMN IF NOT EXISTS auto_disabled_reason text,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.webhook_logs
  ADD COLUMN IF NOT EXISTS duration_ms integer;

COMMENT ON COLUMN public.webhook_configs.secret IS
  'LEGADO, texto puro, sem leitura nem escrita pela API. Não usar: o segredo vive em integration_credentials e é referenciado por secret_ref.';
COMMENT ON COLUMN public.webhook_configs.secret_ref IS
  'Nome da credencial (OUTBOUND_WEBHOOK_SECRET_*) em integration_credentials/ambiente da edge usada para assinar a entrega (X-Signature-256).';

-- 2) Limites no banco --------------------------------------------------------
ALTER TABLE public.webhook_configs DROP CONSTRAINT IF EXISTS webhook_configs_url_https;
ALTER TABLE public.webhook_configs ADD CONSTRAINT webhook_configs_url_https
  CHECK (url ~ '^https://[^[:space:]]+$' AND char_length(url) <= 2048);

ALTER TABLE public.webhook_configs DROP CONSTRAINT IF EXISTS webhook_configs_max_retries_faixa;
ALTER TABLE public.webhook_configs ADD CONSTRAINT webhook_configs_max_retries_faixa
  CHECK (max_retries BETWEEN 0 AND 10);

ALTER TABLE public.webhook_configs DROP CONSTRAINT IF EXISTS webhook_configs_retry_delay_faixa;
ALTER TABLE public.webhook_configs ADD CONSTRAINT webhook_configs_retry_delay_faixa
  CHECK (retry_delay_seconds BETWEEN 10 AND 3600);

ALTER TABLE public.webhook_configs DROP CONSTRAINT IF EXISTS webhook_configs_events_nao_vazio;
ALTER TABLE public.webhook_configs ADD CONSTRAINT webhook_configs_events_nao_vazio
  CHECK (cardinality(events) BETWEEN 1 AND 100);

ALTER TABLE public.webhook_configs DROP CONSTRAINT IF EXISTS webhook_configs_nomes_validos;
ALTER TABLE public.webhook_configs ADD CONSTRAINT webhook_configs_nomes_validos
  CHECK (char_length(btrim(name)) BETWEEN 1 AND 120 AND char_length(btrim(system)) BETWEEN 1 AND 40);

ALTER TABLE public.webhook_configs DROP CONSTRAINT IF EXISTS webhook_configs_secret_ref_formato;
ALTER TABLE public.webhook_configs ADD CONSTRAINT webhook_configs_secret_ref_formato
  CHECK (secret_ref IS NULL OR secret_ref ~ '^OUTBOUND_WEBHOOK_SECRET_[A-Z0-9_]{1,40}$');

CREATE OR REPLACE FUNCTION public.webhook_configs_limite_de_destinos()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  IF (SELECT count(*) FROM public.webhook_configs) >= 30 THEN
    RAISE EXCEPTION 'limite de 30 destinos de notificação atingido'
      USING ERRCODE = '54000';
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.webhook_configs_limite_de_destinos() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_webhook_configs_limite ON public.webhook_configs;
CREATE TRIGGER trg_webhook_configs_limite
  BEFORE INSERT ON public.webhook_configs
  FOR EACH ROW EXECUTE FUNCTION public.webhook_configs_limite_de_destinos();

DROP TRIGGER IF EXISTS trg_webhook_configs_updated_at ON public.webhook_configs;
CREATE TRIGGER trg_webhook_configs_updated_at
  BEFORE UPDATE ON public.webhook_configs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3) Policies ----------------------------------------------------------------
-- A RESTRICTIVE `deny_non_service_role` (USING false) bloquearia qualquer policy
-- nova; o service_role (edge) ignora RLS e continua gravando.
DROP POLICY IF EXISTS deny_non_service_role ON public.webhook_configs;
DROP POLICY IF EXISTS webhook_configs_select ON public.webhook_configs;
DROP POLICY IF EXISTS webhook_configs_insert ON public.webhook_configs;
DROP POLICY IF EXISTS webhook_configs_update ON public.webhook_configs;
DROP POLICY IF EXISTS webhook_configs_delete ON public.webhook_configs;

CREATE POLICY webhook_configs_select
ON public.webhook_configs
FOR SELECT
TO authenticated
USING ((SELECT public.can_view_connections()));

CREATE POLICY webhook_configs_insert
ON public.webhook_configs
FOR INSERT
TO authenticated
WITH CHECK (
  (SELECT public.can_manage_connections())
  AND (user_id IS NULL OR user_id = (SELECT auth.uid()))
);

CREATE POLICY webhook_configs_update
ON public.webhook_configs
FOR UPDATE
TO authenticated
USING ((SELECT public.can_manage_connections()))
WITH CHECK ((SELECT public.can_manage_connections()));

CREATE POLICY webhook_configs_delete
ON public.webhook_configs
FOR DELETE
TO authenticated
USING ((SELECT public.can_manage_connections()));

DROP POLICY IF EXISTS admin_read_webhook_logs ON public.webhook_logs;
DROP POLICY IF EXISTS webhook_logs_select ON public.webhook_logs;

CREATE POLICY webhook_logs_select
ON public.webhook_logs
FOR SELECT
TO authenticated
USING ((SELECT public.can_view_connections()));

-- 4) Privilégios -------------------------------------------------------------
-- GRANT por coluna: `secret` (legado, texto puro) nunca sai pela API. Os
-- contadores e o estado de auto-desativação entram no GRANT UPDATE porque a UI
-- "reativa" um destino zerando as falhas; a escrita fica limitada pela policy a
-- quem tem can_manage_connections() (sem acesso de usuário comum). Quem conta
-- as entregas e dispara o circuit breaker é o service_role, pela função
-- `registrar_entrega_webhook_config` (UPDATE atômico, seção 6).
REVOKE ALL ON TABLE public.webhook_configs FROM PUBLIC;
REVOKE ALL ON TABLE public.webhook_configs FROM anon;
REVOKE ALL ON TABLE public.webhook_configs FROM authenticated;

GRANT SELECT (
  id, user_id, system, name, url, events, is_active, max_retries, retry_delay_seconds,
  last_triggered_at, total_calls, failed_calls, created_at, secret_ref,
  consecutive_failures, auto_disabled_at, auto_disabled_reason, updated_at
) ON TABLE public.webhook_configs TO authenticated;

GRANT INSERT (
  user_id, system, name, url, events, is_active, max_retries, retry_delay_seconds, secret_ref
) ON TABLE public.webhook_configs TO authenticated;

-- Os três últimos existem para a UI reativar o destino (zera as falhas); a UI
-- não grava outros valores neles, mas a coluna aceita qualquer um vindo de quem
-- passa em can_manage_connections().
GRANT UPDATE (
  system, name, url, events, is_active, max_retries, retry_delay_seconds,
  consecutive_failures, auto_disabled_at, auto_disabled_reason
) ON TABLE public.webhook_configs TO authenticated;

GRANT DELETE ON TABLE public.webhook_configs TO authenticated;
GRANT ALL ON TABLE public.webhook_configs TO service_role;

REVOKE ALL ON TABLE public.webhook_logs FROM PUBLIC;
REVOKE ALL ON TABLE public.webhook_logs FROM anon;
REVOKE ALL ON TABLE public.webhook_logs FROM authenticated;
GRANT SELECT ON TABLE public.webhook_logs TO authenticated;
GRANT ALL ON TABLE public.webhook_logs TO service_role;

CREATE INDEX IF NOT EXISTS idx_webhook_logs_created_at
  ON public.webhook_logs (created_at);

-- 5) Retenção ----------------------------------------------------------------
-- O nome da função engana: até aqui ela só limpava webhook_deliveries,
-- inbound_webhook_events e webhook_retry_claims. Corpo anterior preservado
-- (20261029213000); acrescenta webhook_logs e a chave `deleted_notification_logs`.
CREATE OR REPLACE FUNCTION public.cleanup_webhook_logs()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_deleted_outbound integer;
  v_deleted_inbound integer;
  v_deleted_retry_claims integer;
  v_deleted_notification_logs integer;
BEGIN
  DELETE FROM public.webhook_deliveries
  WHERE delivered_at < now() - interval '90 days';
  GET DIAGNOSTICS v_deleted_outbound = ROW_COUNT;

  DELETE FROM public.inbound_webhook_events
  WHERE received_at < now() - interval '90 days';
  GET DIAGNOSTICS v_deleted_inbound = ROW_COUNT;

  DELETE FROM public.webhook_retry_claims
  WHERE claimed_at < now() - interval '90 days';
  GET DIAGNOSTICS v_deleted_retry_claims = ROW_COUNT;

  DELETE FROM public.webhook_logs
  WHERE created_at < now() - interval '90 days';
  GET DIAGNOSTICS v_deleted_notification_logs = ROW_COUNT;

  RETURN jsonb_build_object(
    'ok', true,
    'deleted_outbound', v_deleted_outbound,
    'deleted_inbound', v_deleted_inbound,
    'deleted_retry_claims', v_deleted_retry_claims,
    'deleted_notification_logs', v_deleted_notification_logs,
    'ran_at', now()
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.cleanup_webhook_logs() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_webhook_logs() TO postgres, service_role;

-- 6) Contadores e circuit breaker atômicos ------------------------------------
-- O dispatcher entrega vários eventos em paralelo ao mesmo destino. Ler o
-- contador, somar 1 e gravar de volta perde incrementos (a rajada subconta
-- falhas e o breaker nunca chega ao limite). Aqui o incremento e a decisão do
-- breaker acontecem na mesma instrução, sob o lock da linha.
CREATE OR REPLACE FUNCTION public.registrar_entrega_webhook_config(
  p_id uuid,
  p_sucesso boolean,
  p_limite integer DEFAULT 5
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_ativo boolean;
  v_falhas integer;
  v_desliga boolean;
  v_agora timestamptz := pg_catalog.now();
  v_resultado jsonb;
BEGIN
  SELECT c.is_active, c.consecutive_failures
    INTO v_ativo, v_falhas
  FROM public.webhook_configs c
  WHERE c.id = p_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  -- Destino já inativo não "desliga de novo": preserva quando caiu de verdade.
  v_desliga := NOT p_sucesso AND COALESCE(v_ativo, false) AND (v_falhas + 1) >= p_limite;

  UPDATE public.webhook_configs c
  SET last_triggered_at = v_agora,
      total_calls = COALESCE(c.total_calls, 0) + 1,
      failed_calls = COALESCE(c.failed_calls, 0) + (CASE WHEN p_sucesso THEN 0 ELSE 1 END),
      consecutive_failures = CASE WHEN p_sucesso THEN 0 ELSE c.consecutive_failures + 1 END,
      is_active = CASE WHEN v_desliga THEN false ELSE c.is_active END,
      auto_disabled_at = CASE WHEN v_desliga THEN v_agora ELSE c.auto_disabled_at END,
      auto_disabled_reason = CASE
        WHEN v_desliga THEN (c.consecutive_failures + 1)::text || ' falhas consecutivas (circuit breaker)'
        ELSE c.auto_disabled_reason
      END
  WHERE c.id = p_id
  RETURNING pg_catalog.jsonb_build_object(
    'consecutive_failures', c.consecutive_failures,
    'is_active', c.is_active,
    'auto_disabled', v_desliga
  ) INTO STRICT v_resultado;

  RETURN v_resultado;
END;
$function$;

REVOKE ALL ON FUNCTION public.registrar_entrega_webhook_config(uuid, boolean, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_entrega_webhook_config(uuid, boolean, integer) TO service_role;
