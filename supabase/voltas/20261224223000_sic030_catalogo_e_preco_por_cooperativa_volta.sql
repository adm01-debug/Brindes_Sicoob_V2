-- volta de 20261224223000_sic030_catalogo_e_preco_por_cooperativa.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='sicoob_catalogo_cooperativa' AND policyname='sicoob_catalogo_cooperativa_select') THEN EXECUTE 'DROP POLICY "' || replace('sicoob_catalogo_cooperativa_select','"','""') || '" ON public.sicoob_catalogo_cooperativa'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='sicoob_catalogo_cooperativa' AND policyname='sicoob_catalogo_cooperativa_write') THEN EXECUTE 'DROP POLICY "' || replace('sicoob_catalogo_cooperativa_write','"','""') || '" ON public.sicoob_catalogo_cooperativa'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='sicoob_catalogo_cooperativa' AND t.tgname='sicoob_catalogo_cooperativa_updated_at') THEN EXECUTE 'DROP TRIGGER "' || replace('sicoob_catalogo_cooperativa_updated_at','"','""') || '"' || ' ON public.sicoob_catalogo_cooperativa';END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.sicoob_catalogo_cooperativa_produto_idx') IS NOT NULL THEN DROP INDEX public.sicoob_catalogo_cooperativa_produto_idx; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.sicoob_catalogo_cooperativa_bloqueados_idx') IS NOT NULL THEN DROP INDEX public.sicoob_catalogo_cooperativa_bloqueados_idx; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_catalogo_efetivo(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_catalogo_efetivo(uuid) RESTRICT'; END IF; END $volta$;
DROP TABLE IF EXISTS public.sicoob_catalogo_cooperativa CASCADE;

COMMIT;
