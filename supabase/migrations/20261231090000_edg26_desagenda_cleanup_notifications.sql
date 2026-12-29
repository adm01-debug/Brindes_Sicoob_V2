-- EDG-26 / EDG-55: `cleanup-notifications` volta a ser fonte preservada, sem job.
--
-- Medido em 09/12/2026 (producao, somente leitura) e registrado no cabecalho de
-- 20261202013000: o unico efeito da edge e `supabase.rpc('cleanup_old_notifications')`,
-- que o job `cleanup-old-notifications` (30 3 * * *, 20260916120000) ja executa
-- direto no banco. 20261218240000_var102 agendou a edge assim mesmo, na primeira
-- redacao de VAR-102; 20261223100000_var102_crons_watchers_e_filas_rede_seguranca
-- registrou a redundancia mas desfez so process-queue e process-scheduled-reports.
--
-- Com `runtime: "source-only"` no manifesto, o `net.http_post` do job toma 404
-- toda semana, sem o job falhar. Aqui a rotina e desfeita por inteiro: job,
-- dispatcher e os REVOKEs. Nada e apagado do banco alem do agendamento — a
-- funcao SQL cleanup_old_notifications() e o job que a chama continuam intactos.
--
-- Idempotente: nao quebra se o job ja nao existir.

DO $desagenda$
BEGIN
  IF to_regclass('cron.job') IS NULL THEN
    RETURN;
  END IF;

  PERFORM cron.unschedule(jobid)
  FROM cron.job
  WHERE jobname IN ('cleanup-notifications', 'cleanup-notifications-edge');
END
$desagenda$;

DROP FUNCTION IF EXISTS public.run_cleanup_notifications();
