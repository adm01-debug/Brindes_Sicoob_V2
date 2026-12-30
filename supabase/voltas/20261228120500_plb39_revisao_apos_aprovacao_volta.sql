-- volta de 20261228120500_plb39_revisao_apos_aprovacao.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "sicoob_order_change_requests_read" ON public.sicoob_order_change_requests;
DROP TRIGGER IF EXISTS "trg_sicoob_order_change_requests_updated_at" ON public.sicoob_order_change_requests;
DROP INDEX IF EXISTS public.idx_sicoob_order_change_requests_order CASCADE;
DROP INDEX IF EXISTS public.ux_sicoob_order_change_requests_pendente CASCADE;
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
