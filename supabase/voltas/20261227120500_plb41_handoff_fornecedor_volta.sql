-- volta de 20261227120500_plb41_handoff_fornecedor.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "sicoob_supplier_handoffs_read" ON public.sicoob_supplier_handoffs;
DROP TRIGGER IF EXISTS "plb41_supplier_acceptance_before_production" ON public.sicoob_orders;
DROP TRIGGER IF EXISTS "plb41_protect_supplier_handoff" ON public.sicoob_supplier_handoffs;
DROP INDEX IF EXISTS public.idx_sicoob_supplier_handoffs_order CASCADE;
DROP INDEX IF EXISTS public.idx_sicoob_supplier_handoffs_pending CASCADE;
DROP INDEX IF EXISTS public.ux_sicoob_supplier_handoffs_live CASCADE;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='plb41_actor_can_read_quote' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'plb41_actor_can_read_quote', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='plb41_order_handoff_editable' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'plb41_order_handoff_editable', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='plb41_handoff_content_sha256' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'plb41_handoff_content_sha256', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='send_sicoob_order_supplier_handoff' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'send_sicoob_order_supplier_handoff', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='decide_sicoob_order_supplier_handoff' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'decide_sicoob_order_supplier_handoff', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='get_sicoob_order_supplier_handoff' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'get_sicoob_order_supplier_handoff', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='list_sicoob_supplier_handoffs_pending' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'list_sicoob_supplier_handoffs_pending', a); END LOOP; END $volta$;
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
