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
$function$
