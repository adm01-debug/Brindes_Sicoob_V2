-- EDG-45: `health-check` era sonda de liveness sem nenhum monitor.
--
-- Medido em producao (cfmzkthhgliqelozlmwu) em 07/12/2026:
--   * `cron.job` nao tem job chamando `/functions/v1/health-check`;
--   * nenhum workflow do repo faz probe agendado da edge (o
--     `ConnectionPreflightAlert` testa do navegador, ou seja, so quando alguem
--     esta com o portal aberto);
--   * `workspace_notifications` e o canal que `connections-health-check` usa
--     para incidentes, com dedupe por `metadata->>incident_key`.
-- Resultado: portal fora do ar as 3h da manha nao gerava aviso nenhum.
--
-- Este arquivo entrega o monitor: pg_cron + pg_net batendo em `/health-check`
-- (rota publica, sem banco nem secret) e registrando o resultado em
-- `public.health_probe_runs`. O alerta vai para os administradores em
-- `workspace_notifications` com dedupe de 1h, mesmo formato de incident key do
-- connections-health-check.
--
-- A sonda roda de dentro do banco de proposito: se o banco estiver de pe, a
-- medicao acontece mesmo que o CI do GitHub esteja parado; e o resultado fica
-- auditavel em linha, nao so no log de um workflow.

CREATE TABLE IF NOT EXISTS public.health_probe_runs (
  id bigserial PRIMARY KEY,
  target text NOT NULL,
  status_code integer,
  latency_ms integer,
  ok boolean NOT NULL,
  error_message text,
  probed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_health_probe_runs_probed_at
  ON public.health_probe_runs (probed_at DESC);

GRANT SELECT ON public.health_probe_runs TO authenticated;
GRANT ALL ON public.health_probe_runs TO service_role;

ALTER TABLE public.health_probe_runs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "health_probe_runs_read_admin" ON public.health_probe_runs;
CREATE POLICY "health_probe_runs_read_admin"
  ON public.health_probe_runs FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

COMMENT ON TABLE public.health_probe_runs IS
'EDG-45: uma linha por verificacao de disponibilidade do portal. Alimentada por probe_sicoob_portal_health() a cada 5 minutos.';

-- Enfileira a sonda. O resultado e coletado no ciclo seguinte por
-- collect_sicoob_portal_health(), porque `net.http_post` e assincrono.
CREATE OR REPLACE FUNCTION public.probe_sicoob_portal_health()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, vault, net
AS $function$
DECLARE
  v_project_url text;
  v_request_id bigint;
BEGIN
  SELECT decrypted_secret INTO v_project_url
  FROM vault.decrypted_secrets
  WHERE name = 'sicoob_project_url'
  ORDER BY updated_at DESC
  LIMIT 1;

  v_project_url := rtrim(COALESCE(v_project_url, ''), '/');
  IF v_project_url !~ '^https://[a-z0-9-]+[.]supabase[.]co$' THEN
    RAISE WARNING 'Monitor de disponibilidade nao configurado no Vault';
    RETURN 0;
  END IF;

  SELECT net.http_get(
    url := v_project_url || '/functions/v1/health-check',
    timeout_milliseconds := 10000
  ) INTO v_request_id;

  INSERT INTO public.health_probe_runs (target, ok, error_message)
  VALUES ('health-check', false, 'pendente:request_id=' || v_request_id::text);

  RETURN 1;
END
$function$;

REVOKE ALL ON FUNCTION public.probe_sicoob_portal_health() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.probe_sicoob_portal_health() FROM anon;
REVOKE ALL ON FUNCTION public.probe_sicoob_portal_health() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.probe_sicoob_portal_health() TO service_role;

-- Fecha as sondas pendentes do ciclo anterior e, se as ultimas 3 falharam,
-- avisa os administradores.
CREATE OR REPLACE FUNCTION public.collect_sicoob_portal_health()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, net
AS $function$
DECLARE
  v_falhas integer;
  v_alerta_criado integer := 0;
  v_pendente record;
BEGIN
  FOR v_pendente IN
    SELECT id, error_message
    FROM public.health_probe_runs
    WHERE ok = false AND error_message LIKE 'pendente:request_id=%'
      AND probed_at > now() - interval '30 minutes'
  LOOP
    UPDATE public.health_probe_runs r
    SET status_code = (resp.status_code)::integer,
        ok = COALESCE(resp.status_code, 0) BETWEEN 200 AND 399,
        error_message = CASE
          WHEN resp.error_msg IS NOT NULL THEN resp.error_msg
          WHEN COALESCE(resp.status_code, 0) BETWEEN 200 AND 399 THEN NULL
          WHEN resp.status_code IS NULL THEN 'sem_resposta'
          ELSE 'http_' || resp.status_code::text
        END
    FROM net._http_response resp
    WHERE r.id = v_pendente.id
      AND resp.id = replace(v_pendente.error_message, 'pendente:request_id=', '')::bigint
      AND resp.created > now() - interval '30 minutes';
  END LOOP;

  -- Sem resposta do pg_net apos 30 min, a sonda nunca coletou: conta como falha
  -- para nao mascarar indisponibilidade atras de "pendente".
  UPDATE public.health_probe_runs
  SET error_message = 'sem_resposta'
  WHERE ok = false
    AND error_message LIKE 'pendente:request_id=%'
    AND probed_at < now() - interval '30 minutes';

  SELECT count(*) INTO v_falhas
  FROM (
    SELECT ok FROM public.health_probe_runs
    ORDER BY probed_at DESC
    LIMIT 3
  ) ultimas
  WHERE NOT ok;

  IF v_falhas = 3 THEN
    INSERT INTO public.workspace_notifications
      (user_id, title, message, type, category, action_url, metadata, is_read)
    SELECT
      ur.user_id,
      'Portal indisponivel',
      'As ultimas 3 verificacoes de disponibilidade falharam. O portal pode estar fora do ar.',
      'error',
      'integrations',
      '/admin/auditoria',
      jsonb_build_object(
        'incident_key', 'portal_health_down',
        'source', 'sicoob-portal-health-monitor'
      ),
      false
    FROM public.user_roles ur
    WHERE ur.role = 'admin'
      AND NOT EXISTS (
        SELECT 1 FROM public.workspace_notifications w
        WHERE w.user_id = ur.user_id
          AND w.metadata->>'incident_key' = 'portal_health_down'
          AND w.created_at > now() - interval '1 hour'
      );
    GET DIAGNOSTICS v_alerta_criado = ROW_COUNT;
  END IF;

  -- Retencao: 30 dias de historico e suficiente para tendencia e auditoria.
  DELETE FROM public.health_probe_runs WHERE probed_at < now() - interval '30 days';

  RETURN v_alerta_criado;
END
$function$;

REVOKE ALL ON FUNCTION public.collect_sicoob_portal_health() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.collect_sicoob_portal_health() FROM anon;
REVOKE ALL ON FUNCTION public.collect_sicoob_portal_health() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.collect_sicoob_portal_health() TO service_role;

DO $desagenda$
BEGIN
  PERFORM cron.unschedule(jobid)
  FROM cron.job
  WHERE jobname IN ('sicoob-portal-health-probe', 'sicoob-portal-health-collect');
END
$desagenda$;

-- Sonda a cada 5 minutos: 3 falhas seguidas = 15 min de indisponibilidade
-- antes do alerta, o suficiente para ignorar flap de deploy sem esconder queda.
SELECT cron.schedule(
  'sicoob-portal-health-probe',
  '*/5 * * * *',
  $cron$SELECT public.probe_sicoob_portal_health();$cron$
);

-- Coleta no minuto seguinte (offset para nao competir com a sonda).
SELECT cron.schedule(
  'sicoob-portal-health-collect',
  '2-59/5 * * * *',
  $cron$SELECT public.collect_sicoob_portal_health();$cron$
);
