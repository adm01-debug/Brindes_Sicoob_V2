-- Desfazer de 20261218240000_var102_crons_watchers_e_filas.sql (VAR-102).
-- Volta ao estado anterior: tira as 6 rotinas agendadas e as funcoes que elas
-- chamavam. As funcoes sao as cascas que so chamam dispatch_internal_edge; o
-- dispatch_internal_edge fica, porque outras rotinas da main podem usa-lo
-- (conferir antes de apagar: ver a guarda no fim).
\set ON_ERROR_STOP on
BEGIN;

SELECT cron.unschedule('process-scheduled-reports') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'process-scheduled-reports');
SELECT cron.unschedule('process-queue') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'process-queue');
SELECT cron.unschedule('cleanup-notifications') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'cleanup-notifications');
SELECT cron.unschedule('collections-watcher') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'collections-watcher');
SELECT cron.unschedule('favorites-watcher') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'favorites-watcher');
SELECT cron.unschedule('comparison-price-watcher') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'comparison-price-watcher');

DROP FUNCTION IF EXISTS public.run_process_scheduled_reports();
DROP FUNCTION IF EXISTS public.run_process_queue();
DROP FUNCTION IF EXISTS public.run_cleanup_notifications();
DROP FUNCTION IF EXISTS public.run_comparison_price_watcher();
DROP FUNCTION IF EXISTS public.run_favorites_watcher();
DROP FUNCTION IF EXISTS public.run_collections_watcher();

-- Guarda: nao apagar o dispatch_internal_edge se ainda houver rotina agendada
-- chamando ele. A ausencia dele quebraria essas rotinas em silencio.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE command LIKE '%dispatch_internal_edge%') THEN
    RAISE EXCEPTION 'VAR-102 desfazer: ainda ha rotina agendada usando dispatch_internal_edge. Nao apagar.';
  END IF;
  DROP FUNCTION IF EXISTS public.dispatch_internal_edge(text, jsonb);
END $$;

COMMIT;