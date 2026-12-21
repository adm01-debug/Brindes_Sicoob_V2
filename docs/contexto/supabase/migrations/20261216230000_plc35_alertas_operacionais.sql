-- PLC-35: os paineis de seguranca e de integridade eram passivos - so mostravam
-- numero para quem abrisse a tela. `rls_denial_log` enchia sem ninguem olhar e
-- `cron.job_run_details` so era podado, nunca lido: um job quebrado ficava
-- quebrado em silencio.
--
-- Estas duas funcoes seguem o mesmo caminho do QA-63 (check_webhook_delivery_health):
-- canal `workspace_notifications` com dedupe por `incident_key`, piso de amostra
-- para nao virar ruido e agendamento por pg_cron.

CREATE OR REPLACE FUNCTION public.check_rls_denials()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_table text;
  v_total bigint;
  v_usuarios bigint;
  v_abertos jsonb := '[]'::jsonb;
  v_janela interval := interval '15 minutes';
  v_minimo bigint := 25;
BEGIN
  FOR v_table, v_total, v_usuarios IN
    SELECT d.table_name, count(*), count(DISTINCT d.user_id)
      FROM public.rls_denial_log d
     WHERE d.created_at > now() - v_janela
     GROUP BY d.table_name
    HAVING count(*) >= v_minimo
  LOOP
    v_abertos := v_abertos || jsonb_build_object(
      'table', v_table, 'denials', v_total, 'usuarios', v_usuarios
    );

    IF EXISTS (
      SELECT 1 FROM public.workspace_notifications n
       WHERE n.metadata ->> 'incident_key' = 'rls_denial_burst:' || v_table
         AND n.created_at > now() - v_janela
    ) THEN
      CONTINUE;
    END IF;

    INSERT INTO public.workspace_notifications (user_id, title, message, type, category, action_url, metadata)
    SELECT ur.user_id,
           'Negacoes de RLS em volume',
           format('%s registrou %s negacoes de RLS de %s usuario(s) nos ultimos 15 minutos. Pode ser hook apontando para tabela fora do escopo ou policy quebrada.',
                  v_table, v_total, v_usuarios),
           'warning',
           'security',
           '/admin/seguranca',
           jsonb_build_object(
             'incident_key', 'rls_denial_burst:' || v_table,
             'table', v_table,
             'denials', v_total,
             'usuarios', v_usuarios
           )
      FROM public.user_roles ur
     WHERE ur.role::text = 'admin';
  END LOOP;

  RETURN jsonb_build_object('janela', v_janela, 'tabelas_com_negacao', v_abertos);
END;
$function$;

REVOKE ALL ON FUNCTION public.check_rls_denials() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_rls_denials() TO service_role;

CREATE OR REPLACE FUNCTION public.check_cron_jobs_failing()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_job text;
  v_falhas bigint;
  v_ultimo timestamptz;
  v_msg text;
  v_abertos jsonb := '[]'::jsonb;
  v_janela interval := interval '1 hour';
BEGIN
  -- `cron.job_run_details` guarda todas as execucoes; so interessam os ultimos
  -- 60 min, porque um job quebrado ha tres dias ja foi substituido por outro.
  FOR v_job, v_falhas, v_ultimo, v_msg IN
    SELECT d.jobname, count(*), max(d.start_time), max(d.return_message)
      FROM cron.job_run_details d
     WHERE d.start_time > now() - v_janela
       AND d.status = 'failed'
     GROUP BY d.jobname
    HAVING count(*) >= 2
  LOOP
    v_abertos := v_abertos || jsonb_build_object(
      'job', v_job, 'falhas', v_falhas, 'ultima', v_ultimo
    );

    IF EXISTS (
      SELECT 1 FROM public.workspace_notifications n
       WHERE n.metadata ->> 'incident_key' = 'cron_job_failing:' || v_job
         AND n.created_at > now() - v_janela
    ) THEN
      CONTINUE;
    END IF;

    INSERT INTO public.workspace_notifications (user_id, title, message, type, category, action_url, metadata)
    SELECT ur.user_id,
           'Rotina agendada falhando',
           format('%s falhou %s vez(es) na ultima hora (ultima: %s). Ultimo erro: %s',
                  v_job, v_falhas, to_char(v_ultimo, 'DD/MM HH24:MI'),
                  COALESCE(left(v_msg, 300), 'sem mensagem')),
           'error',
           'system',
           '/admin/seguranca',
           jsonb_build_object(
             'incident_key', 'cron_job_failing:' || v_job,
             'job', v_job,
             'falhas', v_falhas
           )
      FROM public.user_roles ur
     WHERE ur.role::text = 'admin';
  END LOOP;

  RETURN jsonb_build_object('janela', v_janela, 'jobs_com_falha', v_abertos);
END;
$function$;

REVOKE ALL ON FUNCTION public.check_cron_jobs_failing() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_cron_jobs_failing() TO service_role;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('sicoob-rls-denial-health')
      WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'sicoob-rls-denial-health');
    PERFORM cron.schedule(
      'sicoob-rls-denial-health',
      '*/15 * * * *',
      $cron$SELECT public.check_rls_denials();$cron$
    );

    PERFORM cron.unschedule('sicoob-cron-job-health')
      WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'sicoob-cron-job-health');
    PERFORM cron.schedule(
      'sicoob-cron-job-health',
      '7 * * * *',
      $cron$SELECT public.check_cron_jobs_failing();$cron$
    );
  ELSE
    RAISE WARNING 'pg_cron ausente: alertas de RLS e de cron nao agendados.';
  END IF;
END $$;
