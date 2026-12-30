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
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='enqueue_outbound_event' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'enqueue_outbound_event', a); END LOOP; END $volta$;
DROP FUNCTION IF EXISTS public.enqueue_outbound_event(text,jsonb,text,uuid,integer) CASCADE;
DROP FUNCTION IF EXISTS public.claim_outbound_events(integer,integer) CASCADE;
DROP FUNCTION IF EXISTS public.finish_outbound_event(uuid,boolean,integer,text) CASCADE;
DROP FUNCTION IF EXISTS public.enrich_sicoob_order(uuid,text,jsonb,text) CASCADE;
DROP FUNCTION IF EXISTS public.enqueue_sicoob_order_event() CASCADE;
DROP FUNCTION IF EXISTS public.dispatch_outbound_event_worker() CASCADE;
DROP TABLE IF EXISTS public.outbound_event_queue CASCADE;
DROP TABLE IF EXISTS public.sicoob_order_enrichments CASCADE;

COMMIT;
