-- volta de 20261227110000_edg43_monitor_de_erros_persiste_o_que_viu.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='error_monitor_runs' AND policyname='error_monitor_runs_select_telemetry') THEN EXECUTE 'DROP POLICY "' || replace('error_monitor_runs_select_telemetry','"','""') || '" ON public.error_monitor_runs'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.idx_error_monitor_runs_ran_at') IS NOT NULL THEN DROP INDEX public.idx_error_monitor_runs_ran_at; END IF; END $volta$;
DROP TABLE IF EXISTS public.error_monitor_runs CASCADE;

COMMIT;
