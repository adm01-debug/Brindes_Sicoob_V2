-- volta de 20261227120500_plb41_handoff_fornecedor.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "sicoob_supplier_handoffs_read" ON public.sicoob_supplier_handoffs;
DROP TRIGGER IF EXISTS "plb41_supplier_acceptance_before_production" ON public.sicoob_orders;
DROP TRIGGER IF EXISTS "plb41_protect_supplier_handoff" ON public.sicoob_supplier_handoffs;
DROP INDEX IF EXISTS public.idx_sicoob_supplier_handoffs_order CASCADE;
DROP INDEX IF EXISTS public.idx_sicoob_supplier_handoffs_pending CASCADE;
DROP INDEX IF EXISTS public.ux_sicoob_supplier_handoffs_live CASCADE;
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
