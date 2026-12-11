-- DB-37 / DOC-25: expurgo do cache de insights de IA.
--
-- `public.ai_insights_cache` (migration 20260418131950) tem `expires_at`
-- (padrão now()+24h) e índice sobre a coluna, mas nenhum job removia linhas
-- vencidas — a tabela crescia indefinidamente. `market-intelligence-insights`
-- e as demais edges de IA só leem/gravam por `cache_key`; nada depende de
-- manter linha expirada.
--
-- Correção: job diário às 03:41 UTC que remove linhas com `expires_at` no
-- passado. Não toca `ai_usage_events` (telemetria de uso, sem `expires_at`,
-- fora do escopo desta ficha).
--
-- Reversão:
--   SELECT cron.unschedule('expurgo-cache-insights-ia');

DO $block$
BEGIN
  PERFORM cron.unschedule(jobid)
  FROM cron.job
  WHERE jobname = 'expurgo-cache-insights-ia';
END
$block$;

SELECT cron.schedule(
  'expurgo-cache-insights-ia',
  '41 3 * * *',
  $cron$
    DELETE FROM public.ai_insights_cache
    WHERE expires_at < now();
  $cron$
);

DO $assert$
DECLARE
  v_job integer;
BEGIN
  SELECT count(*) INTO v_job
  FROM cron.job
  WHERE jobname = 'expurgo-cache-insights-ia';

  IF v_job <> 1 THEN
    RAISE EXCEPTION 'Job expurgo-cache-insights-ia não foi agendado (encontrado %)', v_job;
  END IF;
END
$assert$;
