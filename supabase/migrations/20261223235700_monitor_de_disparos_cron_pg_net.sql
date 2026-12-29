-- Os despachos de cron por pg_net reportavam verde disparando contra o vazio.
--
-- `net.http_post` e assincrono: devolve o request_id, nao o status HTTP. Quem
-- so devolve esse numero marca a execucao do cron como bem-sucedida mesmo que a
-- Edge Function nao exista. Medido em producao (cfmzkthhgliqelozlmwu,
-- `inventario/estado/banco.json`, medido_em 2026-12-21):
--   * `sicoob-error-monitor` -> 1008 execucoes em 7 dias, 0 falhas;
--   * `inbound-webhook-processor` -> 5040 execucoes em 7 dias, 0 falhas;
--   e o mesmo arquivo lista `error-monitor` e `inbound-webhook-processor` no
--   alerta `edge_sem_deploy` -- as duas funcoes NAO estao publicadas. Ou seja:
--   6 mil disparos "sem falha" contra 404.
--
-- O padrao de coleta ja existe no repositorio e e copiado daqui, nao inventado:
--   * `sicoob_approval_worker_dispatches` + `monitor_sicoob_approval_worker()`
--     (20260922225500) -- uma linha por disparo, resultado materializado de
--     `net._http_response`;
--   * correlacao a prova de request_id reciclado pelo pg_net
--     (20261015102000, com a tolerancia de relogio de 20261127153000) --
--     `DISTINCT ON (r.id)` com `r.created >= d.requested_at - interval '5 seconds'`;
--   * alerta por `workspace_notifications` com dedupe por
--     `metadata->>'incident_key'` (20261207260000, EDG-45).
--
-- Escopo: os dois despachos cegos que continuam vivos.
--   * `dispatch_sicoob_approval_worker` ja tem monitor proprio (20260922225500)
--     e nao e tocado;
--   * `dispatch_quote_bitrix_retry` ficou de fora de proposito: a PLC-42
--     (`20261221120000_plc42_crm_nativo_substitui_bitrix24.sql:386-393`, ja na
--     allowlist) desagenda o cron e faz `DROP FUNCTION ... CASCADE` nela, e a
--     PLC-43 remove as colunas `bitrix_sync_*` de `quotes` que o corpo dela le.
--     Recria-la aqui ressuscitaria funcao morta e quebraria em tempo de
--     execucao.
--
-- NAO publica nem agenda edge nenhuma, e nao mexe na allowlist de
-- `deploy-sicoob-functions.yml`: a publicacao esta travada por limite de plano
-- (`402 entitlement_required / function.max_count`, EDG-55 --
-- `docs/pendencias/EDG-55-capacidade-esgotada-106-fontes-para-100-vagas.md`),
-- decisao do dono. Este arquivo so faz o monitor parar de mentir: enquanto a
-- vaga nao existir, o incidente passa a aparecer em vez de sumir.
--
-- Down:
--   SELECT cron.unschedule('sicoob-cron-dispatch-collect');
--   DROP FUNCTION IF EXISTS public.collect_cron_dispatch_results();
--   DROP TABLE IF EXISTS public.cron_dispatch_runs;
--   (as duas funcoes de dispatch voltam ao corpo anterior, em migration nova)

CREATE TABLE IF NOT EXISTS public.cron_dispatch_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dispatcher text NOT NULL,
  target text NOT NULL,
  request_id bigint NOT NULL,
  state text NOT NULL DEFAULT 'queued'
    CHECK (state IN ('queued', 'succeeded', 'failed', 'timed_out')),
  status_code integer,
  error_message text,
  requested_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  completed_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_cron_dispatch_runs_state
  ON public.cron_dispatch_runs (state, requested_at);

CREATE INDEX IF NOT EXISTS idx_cron_dispatch_runs_queued_request
  ON public.cron_dispatch_runs (request_id, requested_at DESC)
  WHERE state = 'queued';

ALTER TABLE public.cron_dispatch_runs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.cron_dispatch_runs FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cron_dispatch_runs TO service_role;

-- Tabela interna: acesso exclusivo por service_role (BYPASSRLS). A policy
-- RESTRICTIVE documenta a negacao e satisfaz `audit_empty_rls_policies()`,
-- mesmo padrao de 20260928140600.
DROP POLICY IF EXISTS deny_non_service_role ON public.cron_dispatch_runs;
CREATE POLICY deny_non_service_role ON public.cron_dispatch_runs
  AS RESTRICTIVE FOR ALL TO PUBLIC USING (false);

COMMENT ON TABLE public.cron_dispatch_runs IS
'Uma linha por disparo HTTP assincrono feito por cron via pg_net. O resultado e materializado por collect_cron_dispatch_results(), porque net.http_post devolve request_id e nao status HTTP.';

-- Fecha os disparos pendentes lendo net._http_response e, se as 3 ultimas
-- chamadas resolvidas de um destino falharam, avisa os administradores.
CREATE OR REPLACE FUNCTION public.collect_cron_dispatch_results()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, net
AS $function$
DECLARE
  v_alvo record;
  v_falhas integer;
  v_alerta_criado integer := 0;
  v_total_alertas integer := 0;
BEGIN
  -- `DISTINCT ON (r.id)` + janela de tempo evitam atribuir a resposta ao
  -- disparo errado quando o pg_net recicla request_id (20261015102000).
  -- A janela aceita resposta ate 5 s ANTES do disparo porque o relogio de
  -- `net._http_response.created` tem skew em relacao a `requested_at` e grava
  -- a resposta alguns ms antes em ~0,5% dos casos: o `>=` cru descartava
  -- resposta valida e virava timeout falso (medido em producao e corrigido em
  -- 20261127153000 para `monitor_sicoob_approval_worker`). O despacho mais
  -- proximo esta a 2 min (cron `*/2`), entao a janela de 5 s nao alcanca o
  -- disparo anterior.
  WITH respostas AS (
    SELECT DISTINCT ON (r.id)
      d.id AS run_id,
      r.status_code,
      r.error_msg,
      r.content,
      r.timed_out,
      r.created
    FROM net._http_response r
    JOIN public.cron_dispatch_runs d
      ON d.request_id = r.id
     AND d.state = 'queued'
     AND r.created >= d.requested_at - interval '5 seconds'
    ORDER BY r.id, d.requested_at DESC, d.id DESC
  )
  UPDATE public.cron_dispatch_runs d
     SET state = CASE
           WHEN resp.timed_out IS TRUE THEN 'timed_out'
           WHEN resp.error_msg IS NOT NULL THEN 'failed'
           WHEN COALESCE(resp.status_code, 0) NOT BETWEEN 200 AND 399 THEN 'failed'
           ELSE 'succeeded'
         END,
         status_code = resp.status_code,
         error_message = CASE
           WHEN resp.timed_out IS NOT TRUE
            AND resp.error_msg IS NULL
            AND COALESCE(resp.status_code, 0) BETWEEN 200 AND 399 THEN NULL
           ELSE left(COALESCE(resp.error_msg, resp.content), 1000)
         END,
         completed_at = COALESCE(resp.created, clock_timestamp())
    FROM respostas resp
   WHERE d.id = resp.run_id;

  -- Sem resposta do pg_net depois de 5 minutos (o maior timeout dos dois
  -- despachos registrados aqui e de 60s), a chamada nunca foi coletada: conta
  -- como falha, nunca como verde.
  UPDATE public.cron_dispatch_runs
     SET state = 'timed_out',
         error_message = 'sem_resposta_do_pg_net',
         completed_at = clock_timestamp()
   WHERE state = 'queued'
     AND requested_at < clock_timestamp() - interval '5 minutes';

  FOR v_alvo IN
    SELECT DISTINCT target
    FROM public.cron_dispatch_runs
    WHERE requested_at > clock_timestamp() - interval '24 hours'
  LOOP
    SELECT count(*) INTO v_falhas
    FROM (
      SELECT state
      FROM public.cron_dispatch_runs
      WHERE target = v_alvo.target
        AND state <> 'queued'
      ORDER BY requested_at DESC
      LIMIT 3
    ) ultimas
    WHERE state <> 'succeeded';

    IF v_falhas = 3 THEN
      INSERT INTO public.workspace_notifications
        (user_id, title, message, type, category, action_url, metadata, is_read)
      SELECT
        ur.user_id,
        'Rotina automatica falhando',
        'As 3 ultimas chamadas do cron para ' || v_alvo.target ||
          ' falharam. A rotina esta agendada, mas o destino nao responde.',
        'error',
        'integrations',
        '/admin/auditoria',
        jsonb_build_object(
          'incident_key', 'cron_dispatch_down:' || v_alvo.target,
          'source', 'sicoob-cron-dispatch-monitor',
          'target', v_alvo.target
        ),
        false
      FROM public.user_roles ur
      WHERE ur.role = 'admin'
        AND NOT EXISTS (
          SELECT 1 FROM public.workspace_notifications w
          WHERE w.user_id = ur.user_id
            AND w.metadata->>'incident_key' = 'cron_dispatch_down:' || v_alvo.target
            AND w.created_at > clock_timestamp() - interval '1 hour'
        );
      GET DIAGNOSTICS v_alerta_criado = ROW_COUNT;
      v_total_alertas := v_total_alertas + v_alerta_criado;
    END IF;
  END LOOP;

  -- Retencao de 30 dias, igual a sicoob_approval_worker_dispatches.
  DELETE FROM public.cron_dispatch_runs
   WHERE requested_at < clock_timestamp() - interval '30 days';

  RETURN v_total_alertas;
END
$function$;

REVOKE ALL ON FUNCTION public.collect_cron_dispatch_results() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.collect_cron_dispatch_results() TO service_role;

COMMENT ON FUNCTION public.collect_cron_dispatch_results() IS
'Materializa em cron_dispatch_runs o resultado HTTP dos disparos de cron feitos por pg_net e abre incidente em workspace_notifications quando as 3 ultimas chamadas de um destino falham.';

-- 1/2: error-monitor ----------------------------------------------------------
-- Corpo identico ao de 20261206233000, com o registro do disparo.
CREATE OR REPLACE FUNCTION public.dispatch_error_monitor()
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, vault, net
AS $function$
DECLARE
  v_project_url text;
  v_internal_secret text;
  v_request_id bigint;
BEGIN
  SELECT decrypted_secret INTO v_project_url
  FROM vault.decrypted_secrets WHERE name = 'sicoob_project_url'
  ORDER BY updated_at DESC LIMIT 1;

  SELECT decrypted_secret INTO v_internal_secret
  FROM vault.decrypted_secrets WHERE name = 'sicoob_internal_function_secret'
  ORDER BY updated_at DESC LIMIT 1;

  v_project_url := rtrim(COALESCE(v_project_url, ''), '/');
  IF v_project_url !~ '^https://[a-z0-9-]+[.]supabase[.]co$'
     OR length(COALESCE(v_internal_secret, '')) NOT BETWEEN 32 AND 512 THEN
    RAISE WARNING 'Monitor de erros nao configurado no Vault';
    RETURN NULL;
  END IF;

  SELECT net.http_post(
    url := v_project_url || '/functions/v1/error-monitor',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-sicoob-internal-secret', v_internal_secret
    ),
    body := jsonb_build_object('trigger', 'cron'),
    timeout_milliseconds := 60000
  ) INTO v_request_id;

  INSERT INTO public.cron_dispatch_runs (dispatcher, target, request_id)
  VALUES ('dispatch_error_monitor', 'error-monitor', v_request_id);

  RETURN v_request_id;
END
$function$;

-- 2/2: inbound-webhook-processor ----------------------------------------------
-- Corpo identico ao de 20261212030000, com o registro do disparo.
CREATE OR REPLACE FUNCTION public.dispatch_inbound_webhook_processor()
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, vault, net
AS $function$
DECLARE
  v_project_url text;
  v_processor_secret text;
  v_request_id bigint;
BEGIN
  SELECT decrypted_secret INTO v_project_url
  FROM vault.decrypted_secrets
  WHERE name = 'sicoob_project_url'
  ORDER BY updated_at DESC
  LIMIT 1;

  SELECT decrypted_secret INTO v_processor_secret
  FROM vault.decrypted_secrets
  WHERE name = 'sicoob_internal_function_secret'
  ORDER BY updated_at DESC
  LIMIT 1;

  v_project_url := rtrim(COALESCE(v_project_url, ''), '/');
  IF v_project_url !~ '^https://[a-z0-9-]+[.]supabase[.]co$'
     OR length(COALESCE(v_processor_secret, '')) NOT BETWEEN 32 AND 512 THEN
    RAISE WARNING 'Processador de webhooks de entrada sem sicoob_project_url/sicoob_internal_function_secret no Vault';
    RETURN NULL;
  END IF;

  SELECT net.http_post(
    url := v_project_url || '/functions/v1/inbound-webhook-processor',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_processor_secret,
      'x-sicoob-internal-secret', v_processor_secret
    ),
    body := '{"action":"process","origem":"cron-edg17"}'::jsonb,
    timeout_milliseconds := 40000
  ) INTO v_request_id;

  INSERT INTO public.cron_dispatch_runs (dispatcher, target, request_id)
  VALUES ('dispatch_inbound_webhook_processor', 'inbound-webhook-processor', v_request_id);

  RETURN v_request_id;
END;
$function$;

-- A coleta roda nos minutos 3, 9, 15... 57 (`3-57/6`): todos impares, entao
-- nunca caem junto com `inbound-webhook-processor` (`*/2`, 20261212030000:229)
-- nem com `sicoob-error-monitor` (`*/10`, 20261206233000:63), que so rodam em
-- minuto par. O passo anterior (`3-59/5`) dizia o mesmo mas batia nos minutos
-- 8, 18, 28, 38, 48 e 58. O intervalo de 6 min tambem da folga sobre o maior
-- timeout em uso aqui (60s em dispatch_error_monitor) sem antecipar o corte de
-- 5 min: a coleta roda antes da varredura de timeout na mesma chamada, entao
-- disparo com resposta e fechado como resposta, nunca como timeout.
DO $desagenda$
BEGIN
  PERFORM cron.unschedule(jobid)
  FROM cron.job
  WHERE jobname = 'sicoob-cron-dispatch-collect';
END
$desagenda$;

SELECT cron.schedule(
  'sicoob-cron-dispatch-collect',
  '3-57/6 * * * *',
  $cron$SELECT public.collect_cron_dispatch_results();$cron$
);

DO $assert$
DECLARE
  v_job_ativo boolean;
BEGIN
  SELECT active INTO v_job_ativo
  FROM cron.job
  WHERE jobname = 'sicoob-cron-dispatch-collect';

  IF v_job_ativo IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'o coletor de disparos de cron nao ficou agendado e ativo';
  END IF;

  IF has_function_privilege('anon', 'public.collect_cron_dispatch_results()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.collect_cron_dispatch_results()', 'EXECUTE') THEN
    RAISE EXCEPTION 'collect_cron_dispatch_results executavel fora do service_role';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policy
    WHERE polrelid = 'public.cron_dispatch_runs'::regclass
  ) THEN
    RAISE EXCEPTION 'cron_dispatch_runs ficou com RLS sem nenhuma policy';
  END IF;
END
$assert$;
