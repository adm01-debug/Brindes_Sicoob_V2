CREATE OR REPLACE FUNCTION public.check_cron_jobs_failing()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_job text;
  v_ultimo timestamptz;
  v_msg text;
  v_abertos jsonb := '[]'::jsonb;
BEGIN
  -- `starting`/`running` ficam de fora: so conta execucao que ja terminou.
  FOR v_job, v_ultimo, v_msg IN
    SELECT COALESCE(j.jobname, 'job ' || j.jobid),
           max(u.start_time),
           (array_agg(u.return_message ORDER BY u.runid DESC))[1]
      FROM (
        SELECT d.jobid, d.runid, d.status, d.start_time, d.return_message,
               row_number() OVER (PARTITION BY d.jobid ORDER BY d.runid DESC) AS ordem
          FROM cron.job_run_details d
         WHERE d.status IN ('succeeded', 'failed')
      ) u
      JOIN cron.job j ON j.jobid = u.jobid
     WHERE u.ordem <= 2
       AND j.active
     GROUP BY j.jobid, j.jobname
    HAVING count(*) = 2 AND bool_and(u.status = 'failed')
  LOOP
    v_abertos := v_abertos || jsonb_build_object('job', v_job, 'ultima', v_ultimo);

    IF EXISTS (
      SELECT 1 FROM public.workspace_notifications n
       WHERE n.metadata ->> 'incident_key' = 'cron_job_failing:' || v_job
         AND n.created_at > now() - interval '24 hours'
    ) THEN
      CONTINUE;
    END IF;

    INSERT INTO public.workspace_notifications (user_id, title, message, type, category, action_url, metadata)
    SELECT ur.user_id,
           'Rotina agendada falhando',
           format('%s falhou nas 2 ultimas execucoes (ultima: %s). Ultimo erro: %s',
                  v_job, to_char(v_ultimo, 'DD/MM HH24:MI'),
                  COALESCE(left(v_msg, 300), 'sem mensagem')),
           'error',
           'system',
           '/admin/seguranca',
           jsonb_build_object('incident_key', 'cron_job_failing:' || v_job, 'job', v_job)
      FROM public.user_roles ur
     WHERE ur.role::text = 'admin';
  END LOOP;

  RETURN jsonb_build_object('jobs_com_falha', v_abertos);
END;
$function$
