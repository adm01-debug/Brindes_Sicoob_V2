-- volta de 20261227120500_plb41_handoff_fornecedor.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='sicoob_supplier_handoffs' AND policyname='sicoob_supplier_handoffs_read') THEN EXECUTE 'DROP POLICY "' || replace('sicoob_supplier_handoffs_read','"','""') || '" ON public.sicoob_supplier_handoffs'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='sicoob_orders' AND t.tgname='plb41_supplier_acceptance_before_production') THEN EXECUTE 'DROP TRIGGER "' || replace('plb41_supplier_acceptance_before_production','"','""') || '"' || ' ON public.sicoob_orders';END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='sicoob_supplier_handoffs' AND t.tgname='plb41_protect_supplier_handoff') THEN EXECUTE 'DROP TRIGGER "' || replace('plb41_protect_supplier_handoff','"','""') || '"' || ' ON public.sicoob_supplier_handoffs';END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.idx_sicoob_supplier_handoffs_order') IS NOT NULL THEN DROP INDEX public.idx_sicoob_supplier_handoffs_order; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.idx_sicoob_supplier_handoffs_pending') IS NOT NULL THEN DROP INDEX public.idx_sicoob_supplier_handoffs_pending; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.ux_sicoob_supplier_handoffs_live') IS NOT NULL THEN DROP INDEX public.ux_sicoob_supplier_handoffs_live; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.plb41_actor_can_read_quote(uuid,uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.plb41_actor_can_read_quote(uuid,uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.plb41_order_handoff_editable(text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.plb41_order_handoff_editable(text) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.plb41_require_supplier_acceptance_before_production()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.plb41_require_supplier_acceptance_before_production() RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.protect_sicoob_supplier_handoff()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.protect_sicoob_supplier_handoff() RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.plb41_handoff_content_sha256(jsonb,jsonb,uuid,uuid,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.plb41_handoff_content_sha256(jsonb,jsonb,uuid,uuid,text) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.send_sicoob_order_supplier_handoff(uuid,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.send_sicoob_order_supplier_handoff(uuid,text) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.decide_sicoob_order_supplier_handoff(uuid,text,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.decide_sicoob_order_supplier_handoff(uuid,text,text) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.get_sicoob_order_supplier_handoff(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.get_sicoob_order_supplier_handoff(uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.list_sicoob_supplier_handoffs_pending()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.list_sicoob_supplier_handoffs_pending() RESTRICT'; END IF; END $volta$;
DROP TABLE IF EXISTS public.sicoob_supplier_handoffs CASCADE;

COMMIT;
