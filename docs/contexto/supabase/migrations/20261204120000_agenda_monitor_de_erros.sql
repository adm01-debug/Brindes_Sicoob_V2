-- QA-62 / PLC-35: o monitor de erros passa a rodar sozinho.
--
-- Medido em 02/12/2026: `supabase/functions/error-monitor/index.ts` existe,
-- conta os eventos `severity = error` dos ultimos 5 minutos e grava
-- `workspace_notifications` para os admins quando passa de 10. Mas nada o
-- chama: ele nao esta em `supabase/config.toml`, nao tem job em `cron.job` e
-- nao e invocado por nenhum workflow. Na pratica, pico de erro em producao so
-- era descoberto quando o cliente reclamava.
--
-- Faltavam duas pecas, e nenhuma e agendamento:
--
--   1. credencial. A edge exigia role `supervisor` via `authorize()`, que le o
--      JWT do header Authorization. O cron nao tem sessao de usuario. Agora a
--      edge aceita `x-sicoob-internal-secret` (mesmo contrato de
--      `quote-followup-reminders`, `ownership-audit` e demais rotinas de cron)
--      e so cai no `authorize()` quando a credencial interna nao vem. Quem vem
--      do navegador continua precisando de supervisor.
--
--   2. canal de saida. Nao falta: `workspace_notifications` tem o trigger
--      `trg_workspace_notification_push`, que enfileira push real para o
--      usuario. O alerta do monitor chega ao admin pelo mesmo caminho das
--      notificacoes de negocio, sem um segundo canal para manter.
--
-- Cadencia: a propria edge mede uma janela de 5 minutos. Rodar a cada 5 minutos
-- fecha a janela sem buraco e sem contar o mesmo erro duas vezes.

CREATE OR REPLACE FUNCTION public.dispatch_sicoob_error_monitor()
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
    timeout_milliseconds := 30000
  ) INTO v_request_id;

  RETURN v_request_id;
END
$function$;

REVOKE ALL ON FUNCTION public.dispatch_sicoob_error_monitor() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dispatch_sicoob_error_monitor() FROM anon;
REVOKE ALL ON FUNCTION public.dispatch_sicoob_error_monitor() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.dispatch_sicoob_error_monitor() TO service_role;

COMMENT ON FUNCTION public.dispatch_sicoob_error_monitor() IS
'QA-62/PLC-35: dispara error-monitor a cada 5 minutos; a edge conta os erros de telemetria da janela e avisa os admins por workspace_notifications. Le URL e segredo do Vault a cada execucao.';

DO $desagenda$
BEGIN
  PERFORM cron.unschedule(jobid)
  FROM cron.job
  WHERE jobname = 'sicoob-error-monitor';
END
$desagenda$;

SELECT cron.schedule(
  'sicoob-error-monitor',
  '*/5 * * * *',
  $cron$SELECT public.dispatch_sicoob_error_monitor();$cron$
);

DO $assert$
DECLARE
  v_jobs integer;
  v_agenda text;
  v_fn text := 'public.dispatch_sicoob_error_monitor()';
BEGIN
  SELECT count(*), max(schedule) INTO v_jobs, v_agenda
  FROM cron.job
  WHERE jobname = 'sicoob-error-monitor';

  IF v_jobs <> 1 THEN
    RAISE EXCEPTION 'O job de QA-62 nao foi agendado (encontrados %)', v_jobs;
  END IF;

  IF v_agenda IS DISTINCT FROM '*/5 * * * *' THEN
    RAISE EXCEPTION 'Cadencia de QA-62 mudou para %', v_agenda;
  END IF;

  IF has_function_privilege('anon', v_fn, 'EXECUTE') THEN
    RAISE EXCEPTION '% executavel por anon', v_fn;
  END IF;
  IF NOT has_function_privilege('service_role', v_fn, 'EXECUTE') THEN
    RAISE EXCEPTION '% perdeu EXECUTE do service_role', v_fn;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace,
         aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
    WHERE n.nspname = 'public'
      AND p.proname = 'dispatch_sicoob_error_monitor'
      AND a.grantee = 0
      AND a.privilege_type = 'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'despachante de QA-62 executavel por PUBLIC';
  END IF;
END $assert$;

-- =====================================================
-- Down (reversao)
-- =====================================================
--   SELECT cron.unschedule('sicoob-error-monitor');
--   DROP FUNCTION public.dispatch_sicoob_error_monitor();
