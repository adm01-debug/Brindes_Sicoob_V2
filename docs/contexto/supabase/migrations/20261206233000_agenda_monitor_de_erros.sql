-- QA-62: o monitor de erros existia no repositorio mas nunca foi publicado nem
-- agendado, e exigia role supervisor (JWT de pessoa), o que o tornava
-- inagendavel. A funcao passou a aceitar o segredo interno; aqui fica o job.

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

  RETURN v_request_id;
END
$function$;

REVOKE ALL ON FUNCTION public.dispatch_error_monitor() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dispatch_error_monitor() FROM anon;
REVOKE ALL ON FUNCTION public.dispatch_error_monitor() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.dispatch_error_monitor() TO service_role;

COMMENT ON FUNCTION public.dispatch_error_monitor() IS
'QA-62: dispara error-monitor a cada 10 minutos para detectar picos de erro de consulta na telemetria.';

DO $desagenda$
BEGIN
  PERFORM cron.unschedule(jobid)
  FROM cron.job
  WHERE jobname = 'sicoob-error-monitor';
END
$desagenda$;

SELECT cron.schedule(
  'sicoob-error-monitor',
  '*/10 * * * *',
  $cron$SELECT public.dispatch_error_monitor();$cron$
);

DO $assert$
DECLARE
  v_job_ativo boolean;
BEGIN
  SELECT active INTO v_job_ativo
  FROM cron.job
  WHERE jobname = 'sicoob-error-monitor';

  IF v_job_ativo IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'o job do monitor de erros nao ficou agendado e ativo';
  END IF;

  IF has_function_privilege('anon', 'public.dispatch_error_monitor()', 'EXECUTE') THEN
    RAISE EXCEPTION 'dispatch_error_monitor executavel por anon';
  END IF;
  IF has_function_privilege('authenticated', 'public.dispatch_error_monitor()', 'EXECUTE') THEN
    RAISE EXCEPTION 'dispatch_error_monitor executavel por authenticated';
  END IF;
END
$assert$;
