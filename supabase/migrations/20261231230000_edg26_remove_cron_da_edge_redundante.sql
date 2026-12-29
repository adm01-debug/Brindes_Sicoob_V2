-- EDG-26 (fechamento): o cron `cleanup-notifications` disparava a edge de mesmo
-- slug, que era `source-only`, entao o job ficava verde no `cron.job` sem
-- nenhum efeito. O gate `scripts/check-edge-authorization.mjs` (contrato 4c)
-- passou a acusar isso.
--
-- Decisao medida em 01/12/2026 (registrada em 20261202013000): a edge e
-- redundante — o unico efeito dela e `supabase.rpc('cleanup_old_notifications')`
-- e essa funcao JA roda no job `cleanup-old-notifications` (`30 3 * * *`,
-- criado em 20260916120000). Agendar os dois seria executar a mesma limpeza
-- duas vezes. Publicar a edge custaria uma vaga de runtime sem ganho.
--
-- Entao o cron sai, a edge volta a ser a fonte preservada (runtime
-- "source-only") e nada mais muda. A fonte da edge continua versionada.

SELECT cron.unschedule('cleanup-notifications')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'cleanup-notifications');

DROP FUNCTION IF EXISTS public.run_cleanup_notifications();