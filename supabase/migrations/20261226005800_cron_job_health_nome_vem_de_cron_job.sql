-- `check_cron_jobs_failing()` (PLC-35) falhava em toda execucao com
-- `column d.jobname does not exist`: `cron.job_run_details` so tem `jobid`, o
-- nome do job mora em `cron.job`. O alerta de cron quebrado nunca rodou.
--
-- Alem do join, muda a regra: "2 falhas em 1 hora" nunca disparava para job de
-- hora em hora ou mais raro. Agora alerta quando as 2 ultimas execucoes
-- concluidas de um job ativo falharam, no maximo 1 vez por job a cada 24 h.
-- Limite: `prune-cron-job-run-details` apaga historico com mais de 7 dias, entao
-- job semanal ou mensal nunca acumula 2 execucoes e nao e coberto.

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
$function$;

-- O default privilege do Supabase da EXECUTE direto a anon/authenticated, que o
-- `REVOKE ... FROM PUBLIC` da PLC-35 nao tirava, nas duas funcoes SECURITY
-- DEFINER. So o pg_cron (dono) e o service_role precisam chamar.
REVOKE ALL ON FUNCTION public.check_cron_jobs_failing() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_cron_jobs_failing() TO service_role;

REVOKE ALL ON FUNCTION public.check_rls_denials() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rls_denials() TO service_role;
