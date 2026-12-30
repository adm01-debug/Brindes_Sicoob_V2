-- volta de 20261227110000_edg43_monitor_de_erros_persiste_o_que_viu.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "error_monitor_runs_select_telemetry" ON public.error_monitor_runs;
DROP INDEX IF EXISTS public.idx_error_monitor_runs_ran_at CASCADE;
DROP TABLE IF EXISTS public.error_monitor_runs CASCADE;

COMMIT;
