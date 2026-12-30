-- volta de 20261224203000_plc20_divida_tecnica_semanal.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='sicoob_technical_debt_snapshots' AND policyname='divida tecnica visivel para admin e gerente') THEN EXECUTE 'DROP POLICY "' || replace('divida tecnica visivel para admin e gerente','"','""') || '" ON public.sicoob_technical_debt_snapshots'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='sicoob_technical_debt_snapshots' AND policyname='somente admin registra foto de divida') THEN EXECUTE 'DROP POLICY "' || replace('somente admin registra foto de divida','"','""') || '" ON public.sicoob_technical_debt_snapshots'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='sicoob_technical_debt_snapshots' AND policyname='somente admin corrige foto de divida') THEN EXECUTE 'DROP POLICY "' || replace('somente admin corrige foto de divida','"','""') || '" ON public.sicoob_technical_debt_snapshots'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.idx_sicoob_technical_debt_semana') IS NOT NULL THEN DROP INDEX public.idx_sicoob_technical_debt_semana; END IF; END $volta$;
DROP TABLE IF EXISTS public.sicoob_technical_debt_snapshots CASCADE;

COMMIT;
