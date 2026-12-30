-- volta de 20261228120500_plb39_revisao_apos_aprovacao.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "sicoob_order_change_requests_read" ON public.sicoob_order_change_requests;
DROP TRIGGER IF EXISTS "trg_sicoob_order_change_requests_updated_at" ON public.sicoob_order_change_requests;
DROP INDEX IF EXISTS public.idx_sicoob_order_change_requests_order CASCADE;
DROP INDEX IF EXISTS public.ux_sicoob_order_change_requests_pendente CASCADE;
DO $volta$ BEGIN IF to_regprocedure('public.plb39_aplicar_revisao(text,uuid,uuid,integer)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.plb39_aplicar_revisao(text,uuid,uuid,integer) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.plb39_recalcular_total_pedido(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.plb39_recalcular_total_pedido(uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.plb39_invalidar_aceites(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.plb39_invalidar_aceites(uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.plb39_invalidar_arte(uuid,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.plb39_invalidar_arte(uuid,text) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.request_sicoob_order_change(uuid,text,uuid,uuid,integer,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.request_sicoob_order_change(uuid,text,uuid,uuid,integer,text) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.decide_sicoob_order_change(uuid,boolean,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.decide_sicoob_order_change(uuid,boolean,text) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.get_sicoob_order_change(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.get_sicoob_order_change(uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.list_sicoob_order_changes_pending()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.list_sicoob_order_changes_pending() RESTRICT'; END IF; END $volta$;
DROP TABLE IF EXISTS public.sicoob_order_change_requests CASCADE;

COMMIT;
