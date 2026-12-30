-- volta de 20261224140000_sic141_parametros_operacionais_por_cooperativa.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='sicoob_parametros_cooperativa' AND policyname='sicoob_parametros_select') THEN EXECUTE 'DROP POLICY "' || replace('sicoob_parametros_select','"','""') || '" ON public.sicoob_parametros_cooperativa'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.sicoob_parametros_uma_vigente') IS NOT NULL THEN DROP INDEX public.sicoob_parametros_uma_vigente; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.sicoob_parametros_historico_idx') IS NOT NULL THEN DROP INDEX public.sicoob_parametros_historico_idx; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_parametros_vigentes(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_parametros_vigentes(uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_definir_parametros_cooperativa(uuid,integer,integer,numeric,integer,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_definir_parametros_cooperativa(uuid,integer,integer,numeric,integer,text) RESTRICT'; END IF; END $volta$;
DROP TABLE IF EXISTS public.sicoob_parametros_cooperativa CASCADE;

COMMIT;
