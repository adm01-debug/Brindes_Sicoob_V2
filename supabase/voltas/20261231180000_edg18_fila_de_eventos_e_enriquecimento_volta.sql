-- volta de 20261231180000_edg18_fila_de_eventos_e_enriquecimento.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "admins read outbound_event_queue" ON public.outbound_event_queue;
DROP POLICY IF EXISTS "sicoob_order_enrichments_leitura" ON public.sicoob_order_enrichments;
DROP TRIGGER IF EXISTS "trg_sicoob_orders_evento_saida" ON public.sicoob_orders;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='sicoob_orders' AND column_name='enrichment') THEN ALTER TABLE public.sicoob_orders DROP COLUMN enrichment CASCADE; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='sicoob_orders' AND column_name='enriched_at') THEN ALTER TABLE public.sicoob_orders DROP COLUMN enriched_at CASCADE; END IF; END $volta$;
DROP INDEX IF EXISTS public.idx_outbound_event_queue_pronta CASCADE;
DROP INDEX IF EXISTS public.idx_outbound_event_queue_origem CASCADE;
DROP INDEX IF EXISTS public.uq_outbound_event_queue_dedupe CASCADE;
DROP INDEX IF EXISTS public.idx_sicoob_order_enrichments_order CASCADE;
DO $volta$ BEGIN IF to_regprocedure('public.enqueue_outbound_event(text,jsonb,text,uuid,integer)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.enqueue_outbound_event(text,jsonb,text,uuid,integer) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.claim_outbound_events(integer,integer)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.claim_outbound_events(integer,integer) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.finish_outbound_event(uuid,boolean,integer,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.finish_outbound_event(uuid,boolean,integer,text) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.enrich_sicoob_order(uuid,text,jsonb,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.enrich_sicoob_order(uuid,text,jsonb,text) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.enqueue_sicoob_order_event()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.enqueue_sicoob_order_event() RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.dispatch_outbound_event_worker()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.dispatch_outbound_event_worker() RESTRICT'; END IF; END $volta$;
DROP TABLE IF EXISTS public.outbound_event_queue CASCADE;
DROP TABLE IF EXISTS public.sicoob_order_enrichments CASCADE;

COMMIT;
