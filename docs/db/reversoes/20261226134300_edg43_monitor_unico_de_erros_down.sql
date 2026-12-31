-- Reversao de 20261226134300_edg43_monitor_unico_de_erros.sql.
-- Reversao completa: desagenda o monitor em SQL, remove as duas funcoes e devolve o
-- INSERT direto do cliente em `query_telemetry` (reabre a forja de telemetria).
-- O historico em `qa_block_monitor_runs` e os avisos ja enviados ficam.
-- Depois disto o botao "Verificar agora" volta a falhar.

SELECT cron.unschedule('sicoob-error-monitor');

DROP FUNCTION IF EXISTS public.run_error_monitor_now();
DROP FUNCTION IF EXISTS public.record_error_monitor_run(text, uuid);

-- Grant e policy anteriores (catalogo de producao, 26/12/2026).
GRANT INSERT ON public.query_telemetry TO anon, authenticated;
DROP POLICY IF EXISTS "Authenticated users can insert own telemetry" ON public.query_telemetry;
CREATE POLICY "Authenticated users can insert own telemetry" ON public.query_telemetry
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

-- Estado anterior em producao (26/12/2026): job agendado, mas inativo.
SELECT cron.schedule(
  'sicoob-error-monitor',
  '*/10 * * * *',
  $cron$SELECT public.dispatch_error_monitor();$cron$
);
SELECT cron.alter_job(jobid, active := false) FROM cron.job WHERE jobname = 'sicoob-error-monitor';
