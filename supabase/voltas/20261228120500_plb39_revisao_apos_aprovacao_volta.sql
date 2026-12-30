-- volta de 20261228120500_plb39_revisao_apos_aprovacao.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "sicoob_order_change_requests_read" ON public.sicoob_order_change_requests;
DROP TRIGGER IF EXISTS "trg_sicoob_order_change_requests_updated_at" ON public.sicoob_order_change_requests;
DROP INDEX IF EXISTS public.idx_sicoob_order_change_requests_order CASCADE;
DROP INDEX IF EXISTS public.ux_sicoob_order_change_requests_pendente CASCADE;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='request_sicoob_order_change' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'request_sicoob_order_change', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='decide_sicoob_order_change' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'decide_sicoob_order_change', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='get_sicoob_order_change' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'get_sicoob_order_change', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='list_sicoob_order_changes_pending' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'list_sicoob_order_changes_pending', a); END LOOP; END $volta$;
DROP FUNCTION IF EXISTS public.plb39_aplicar_revisao(text,uuid,uuid,integer) CASCADE;
DROP FUNCTION IF EXISTS public.plb39_recalcular_total_pedido(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.plb39_invalidar_aceites(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.plb39_invalidar_arte(uuid,text) CASCADE;
DROP FUNCTION IF EXISTS public.request_sicoob_order_change(uuid,text,uuid,uuid,integer,text) CASCADE;
DROP FUNCTION IF EXISTS public.decide_sicoob_order_change(uuid,boolean,text) CASCADE;
DROP FUNCTION IF EXISTS public.get_sicoob_order_change(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.list_sicoob_order_changes_pending() CASCADE;
DROP TABLE IF EXISTS public.sicoob_order_change_requests CASCADE;

COMMIT;
