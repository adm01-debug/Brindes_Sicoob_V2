-- EDG-41 (fatia final): agenda as duas rotinas que persistem resultado.
--
-- O item lista 13 "rotinas de cron" sem agendamento. Medido em producao
-- (cfmzkthhgliqelozlmwu) em 01/12/2026, cruzando `cron.job` (21 jobs) com as
-- 9 funcoes public que contem '/functions/v1/' no corpo:
--
--   ja rodam          send-scheduled-reports (scheduled-reports-worker),
--                     connections-health-check (connections-health-check)
--   nao e rotina      send-notification -- chamada por enqueue_notification_push()
--   redundante        cleanup-notifications -- a funcao SQL cleanup_old_notifications()
--                     ja roda no job cleanup-old-notifications (30 3 * * *)
--   agendadas em      collections-watcher, favorites-watcher,
--   20261201220000    comparison-price-watcher
--   esta migration    quote-followup-reminders, ownership-audit
--
-- As quatro restantes NAO entram, e o motivo esta medido:
--   * process-queue: o unico efeito e `supabase.rpc('cleanup_old_notifications')`
--     (index.ts:28), que o job cleanup-old-notifications ja executa direto no
--     banco. Agendar seria executar a mesma limpeza duas vezes.
--   * process-scheduled-reports: segunda implementacao do mesmo trabalho de
--     send-scheduled-reports (le `scheduled_reports`, envia e-mail, atualiza
--     next_run). Agendar as duas enviaria o mesmo relatorio duas vezes.
--   * send-digest: le `workspace_notifications` para montar resumo; o resumo
--     que a UI de preferencias promete esta em `notification_digests`, coberto
--     pelo worker de ADM-27 (dispatch-notification-queue). Decidir qual das
--     duas e a boa e escopo de ADM-27/DB-22, nao de agendamento.
--   * monthly-health-report: so devolve o relatorio no corpo da resposta HTTP
--     (index.ts:57-75), nao grava em tabela nenhuma. `net.http_post` descarta o
--     corpo, entao um cron produziria zero efeito. Precisa de persistencia
--     antes de ter agendamento.
--
-- Padrao: igual a `dispatch_scheduled_reports` / `dispatch_sicoob_price_watchers`
-- -- SECURITY DEFINER, URL e segredo lidos do Vault a cada execucao, WARNING sem
-- quebra quando o Vault nao esta provisionado, `net.http_post` assincrono.
-- Um despachante por rotina: as duas tem donos e cadencias independentes.

CREATE OR REPLACE FUNCTION public.dispatch_sicoob_quote_followup()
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
    RAISE WARNING 'Lembrete de follow-up nao configurado no Vault';
    RETURN NULL;
  END IF;

  SELECT net.http_post(
    url := v_project_url || '/functions/v1/quote-followup-reminders',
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

REVOKE ALL ON FUNCTION public.dispatch_sicoob_quote_followup() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dispatch_sicoob_quote_followup() FROM anon;
REVOKE ALL ON FUNCTION public.dispatch_sicoob_quote_followup() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.dispatch_sicoob_quote_followup() TO service_role;

COMMENT ON FUNCTION public.dispatch_sicoob_quote_followup() IS
'EDG-41: dispara quote-followup-reminders, que grava em follow_up_reminders os orcamentos enviados ha 2+ dias e ainda nao vistos pelo cliente. Le URL e segredo do Vault a cada execucao.';

CREATE OR REPLACE FUNCTION public.dispatch_sicoob_ownership_audit()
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
    RAISE WARNING 'Auditoria de dono nao configurada no Vault';
    RETURN NULL;
  END IF;

  SELECT net.http_post(
    url := v_project_url || '/functions/v1/ownership-audit',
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

REVOKE ALL ON FUNCTION public.dispatch_sicoob_ownership_audit() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dispatch_sicoob_ownership_audit() FROM anon;
REVOKE ALL ON FUNCTION public.dispatch_sicoob_ownership_audit() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.dispatch_sicoob_ownership_audit() TO service_role;

COMMENT ON FUNCTION public.dispatch_sicoob_ownership_audit() IS
'EDG-41: dispara ownership-audit, que roda audit_ownership_orphans() e grava o resultado em ownership_audit_reports. Le URL e segredo do Vault a cada execucao.';

DO $desagenda$
BEGIN
  PERFORM cron.unschedule(jobid)
  FROM cron.job
  WHERE jobname IN ('sicoob-quote-followup', 'sicoob-ownership-audit');
END
$desagenda$;

-- 06:20 UTC = 03:20 em Brasilia. A edge e idempotente por dia
-- (quote-followup-reminders consulta follow_up_reminders antes de inserir),
-- entao uma execucao diaria e o contrato que ela espera.
SELECT cron.schedule(
  'sicoob-quote-followup',
  '20 6 * * *',
  $cron$SELECT public.dispatch_sicoob_quote_followup();$cron$
);

-- 06:50 UTC, depois do follow-up, para os dois nao competirem por conexao.
SELECT cron.schedule(
  'sicoob-ownership-audit',
  '50 6 * * *',
  $cron$SELECT public.dispatch_sicoob_ownership_audit();$cron$
);

DO $assert$
DECLARE
  v_jobs integer;
  v_fn text;
BEGIN
  SELECT count(*) INTO v_jobs
  FROM cron.job
  WHERE jobname IN ('sicoob-quote-followup', 'sicoob-ownership-audit');

  IF v_jobs <> 2 THEN
    RAISE EXCEPTION 'Os dois jobs de EDG-41 nao foram agendados (encontrados %)', v_jobs;
  END IF;

  FOREACH v_fn IN ARRAY ARRAY[
    'public.dispatch_sicoob_quote_followup()',
    'public.dispatch_sicoob_ownership_audit()'
  ] LOOP
    IF has_function_privilege('anon', v_fn, 'EXECUTE') THEN
      RAISE EXCEPTION '% executavel por anon', v_fn;
    END IF;
    IF NOT has_function_privilege('service_role', v_fn, 'EXECUTE') THEN
      RAISE EXCEPTION '% perdeu EXECUTE do service_role', v_fn;
    END IF;
  END LOOP;

  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace,
         aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
    WHERE n.nspname = 'public'
      AND p.proname IN ('dispatch_sicoob_quote_followup', 'dispatch_sicoob_ownership_audit')
      AND a.grantee = 0
      AND a.privilege_type = 'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'despachante de EDG-41 executavel por PUBLIC';
  END IF;
END $assert$;

-- =====================================================
-- Down (reversao)
-- =====================================================
--   SELECT cron.unschedule('sicoob-quote-followup');
--   SELECT cron.unschedule('sicoob-ownership-audit');
--   DROP FUNCTION IF EXISTS public.dispatch_sicoob_quote_followup();
--   DROP FUNCTION IF EXISTS public.dispatch_sicoob_ownership_audit();
--
-- Reverter e seguro: as funcoes so enfileiram chamadas HTTP. As linhas ja
-- gravadas em follow_up_reminders e ownership_audit_reports permanecem.
