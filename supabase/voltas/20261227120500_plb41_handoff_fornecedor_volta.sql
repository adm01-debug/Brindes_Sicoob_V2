-- volta de 20261227120500_plb41_handoff_fornecedor.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "sicoob_supplier_handoffs_read" ON public.sicoob_supplier_handoffs;
DROP TRIGGER IF EXISTS "plb41_supplier_acceptance_before_production" ON public.sicoob_orders;
DROP TRIGGER IF EXISTS "plb41_protect_supplier_handoff" ON public.sicoob_supplier_handoffs;
DROP INDEX IF EXISTS public.idx_sicoob_supplier_handoffs_order CASCADE;
DROP INDEX IF EXISTS public.idx_sicoob_supplier_handoffs_pending CASCADE;
DROP INDEX IF EXISTS public.ux_sicoob_supplier_handoffs_live CASCADE;
DROP FUNCTION IF EXISTS public.plb41_actor_can_read_quote(uuid,uuid) CASCADE;
DROP FUNCTION IF EXISTS public.plb41_order_handoff_editable(text) CASCADE;
DROP FUNCTION IF EXISTS public.plb41_require_supplier_acceptance_before_production() CASCADE;
DROP FUNCTION IF EXISTS public.protect_sicoob_supplier_handoff() CASCADE;
DROP FUNCTION IF EXISTS public.plb41_handoff_content_sha256(jsonb,jsonb,uuid,uuid,text) CASCADE;
DROP FUNCTION IF EXISTS public.send_sicoob_order_supplier_handoff(uuid,text) CASCADE;
DROP FUNCTION IF EXISTS public.decide_sicoob_order_supplier_handoff(uuid,text,text) CASCADE;
DROP FUNCTION IF EXISTS public.get_sicoob_order_supplier_handoff(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.list_sicoob_supplier_handoffs_pending() CASCADE;
DROP TABLE IF EXISTS public.sicoob_supplier_handoffs CASCADE;

COMMIT;
