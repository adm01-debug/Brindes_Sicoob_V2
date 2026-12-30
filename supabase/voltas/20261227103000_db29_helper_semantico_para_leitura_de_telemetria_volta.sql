-- volta de 20261227103000_db29_helper_semantico_para_leitura_de_telemetria.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='telemetry_events' AND policyname='sicoob_merged_4bb6533070d1ac18_select') THEN EXECUTE 'DROP POLICY "sicoob_merged_4bb6533070d1ac18_select" ON public.telemetry_events'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.can_read_telemetry(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.can_read_telemetry(uuid) RESTRICT'; END IF; END $volta$;

COMMIT;
