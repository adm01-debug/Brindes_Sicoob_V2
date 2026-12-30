-- volta de 20261229120000_plb42_producao_controle_qualidade.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='sicoob_production_batches' AND policyname='sicoob_production_batches_read') THEN EXECUTE 'DROP POLICY "' || replace('sicoob_production_batches_read','"','""') || '" ON public.sicoob_production_batches'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='sicoob_production_batches' AND t.tgname='trg_sicoob_production_batches_updated_at') THEN EXECUTE 'DROP TRIGGER "' || replace('trg_sicoob_production_batches_updated_at','"','""') || '"' || ' ON public.sicoob_production_batches';END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.idx_sicoob_production_batches_order') IS NOT NULL THEN DROP INDEX public.idx_sicoob_production_batches_order; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.ux_sicoob_production_batches_aberto') IS NOT NULL THEN DROP INDEX public.ux_sicoob_production_batches_aberto; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.plb42_arte_aprovada_vigente(uuid,uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.plb42_arte_aprovada_vigente(uuid,uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.open_sicoob_production_batch(uuid,uuid,text,text,text,integer)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.open_sicoob_production_batch(uuid,uuid,text,text,text,integer) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.confirm_sicoob_production_batch_material(uuid,text,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.confirm_sicoob_production_batch_material(uuid,text,text) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.record_sicoob_production_batch(uuid,integer,integer)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.record_sicoob_production_batch(uuid,integer,integer) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.inspect_sicoob_production_batch(uuid,boolean,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.inspect_sicoob_production_batch(uuid,boolean,text) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.cancel_sicoob_production_batch(uuid,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.cancel_sicoob_production_batch(uuid,text) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.list_sicoob_production_batches(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.list_sicoob_production_batches(uuid) RESTRICT'; END IF; END $volta$;
DROP TABLE IF EXISTS public.sicoob_production_batches CASCADE;

COMMIT;
