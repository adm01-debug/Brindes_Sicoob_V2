-- Desfazer de 20261227120100_plc35_alerta_hook_silencioso.sql (PLC-35).
-- Volta ao estado anterior: funcao check_query_denials() nao existia em
-- producao (pg_proc sem a funcao) e o cron sicoob-query-denial-health nao
-- estava agendado. A funcao check_rls_denials() (outra, do lote anterior)
-- nao e tocada.
\set ON_ERROR_STOP on
BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'sicoob-query-denial-health';
  END IF;
END $$;

REVOKE ALL ON FUNCTION public.check_query_denials() FROM PUBLIC, anon, authenticated, service_role;
DROP FUNCTION IF EXISTS public.check_query_denials();

COMMIT;
