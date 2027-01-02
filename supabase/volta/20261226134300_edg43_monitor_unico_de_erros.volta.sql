-- Desfazer de 20261226134300_edg43_monitor_unico_de_erros.sql.
-- Copiado do rascunho do conferente; o rascunho devolveu o original (SIM).
\set ON_ERROR_STOP on
BEGIN;
-- RASCUNHO gerado por conferir-entrega.py a partir da estrutura real. Leia, complete o que estiver em FALTA e rode a conferencia de novo.
BEGIN;
DROP POLICY IF EXISTS "Authenticated users can insert own telemetry" ON public."query_telemetry";
CREATE POLICY "Authenticated users can insert own telemetry" ON public.query_telemetry AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));
DROP FUNCTION IF EXISTS record_error_monitor_run(text,uuid);
DROP FUNCTION IF EXISTS run_error_monitor_now();
-- Desfazer nunca devolve acesso a visitante: a 20261226134300 faz
-- REVOKE INSERT ... FROM anon, authenticated, entao a volta restaura apenas
-- quem tinha o privilegio de fato (authenticated). O anon segue sem INSERT.
GRANT INSERT ON query_telemetry TO authenticated;
COMMIT;
COMMIT;

-- Agendamento do monitor como estava antes: a cada 10 min, pela edge, desligado.
SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'sicoob-error-monitor';
SELECT cron.schedule('sicoob-error-monitor', '*/10 * * * *', 'SELECT public.dispatch_error_monitor();');
SELECT cron.alter_job(jobid, active := false) FROM cron.job WHERE jobname = 'sicoob-error-monitor';
