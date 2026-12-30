-- volta de 20261231180000_edg18_fila_de_eventos_e_enriquecimento.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='outbound_event_queue' AND policyname='admins read outbound_event_queue') THEN EXECUTE 'DROP POLICY "' || replace('admins read outbound_event_queue','"','""') || '" ON public.outbound_event_queue'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='sicoob_order_enrichments' AND policyname='sicoob_order_enrichments_leitura') THEN EXECUTE 'DROP POLICY "' || replace('sicoob_order_enrichments_leitura','"','""') || '" ON public.sicoob_order_enrichments'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='sicoob_orders' AND t.tgname='trg_sicoob_orders_evento_saida') THEN EXECUTE 'DROP TRIGGER "' || replace('trg_sicoob_orders_evento_saida','"','""') || '"' || ' ON public.sicoob_orders';END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='sicoob_orders' AND column_name='enrichment') THEN ALTER TABLE public.sicoob_orders DROP COLUMN enrichment CASCADE; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='sicoob_orders' AND column_name='enriched_at') THEN ALTER TABLE public.sicoob_orders DROP COLUMN enriched_at CASCADE; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.idx_outbound_event_queue_pronta') IS NOT NULL THEN DROP INDEX public.idx_outbound_event_queue_pronta; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.idx_outbound_event_queue_origem') IS NOT NULL THEN DROP INDEX public.idx_outbound_event_queue_origem; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.uq_outbound_event_queue_dedupe') IS NOT NULL THEN DROP INDEX public.uq_outbound_event_queue_dedupe; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.idx_sicoob_order_enrichments_order') IS NOT NULL THEN DROP INDEX public.idx_sicoob_order_enrichments_order; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.enqueue_outbound_event(text,jsonb,text,uuid,integer)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.enqueue_outbound_event(text,jsonb,text,uuid,integer) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.claim_outbound_events(integer,integer)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.claim_outbound_events(integer,integer) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.finish_outbound_event(uuid,boolean,integer,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.finish_outbound_event(uuid,boolean,integer,text) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.enrich_sicoob_order(uuid,text,jsonb,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.enrich_sicoob_order(uuid,text,jsonb,text) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.enqueue_sicoob_order_event()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.enqueue_sicoob_order_event() RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.dispatch_outbound_event_worker()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.dispatch_outbound_event_worker() RESTRICT'; END IF; END $volta$;
DROP TABLE IF EXISTS public.outbound_event_queue CASCADE;
DROP TABLE IF EXISTS public.sicoob_order_enrichments CASCADE;

COMMIT;
