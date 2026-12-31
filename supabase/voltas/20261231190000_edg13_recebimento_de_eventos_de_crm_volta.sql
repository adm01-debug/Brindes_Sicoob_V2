-- volta de 20261231190000_edg13_recebimento_de_eventos_de_crm.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='crm_deal_events' AND policyname='crm_deal_events_leitura') THEN EXECUTE 'DROP POLICY "' || replace('crm_deal_events_leitura','"','""') || '" ON public.crm_deal_events'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='crm_deals' AND column_name='external_id') THEN ALTER TABLE public.crm_deals DROP COLUMN external_id CASCADE; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='crm_deals' AND column_name='source_system') THEN ALTER TABLE public.crm_deals DROP COLUMN source_system CASCADE; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='crm_deals' AND column_name='last_event_at') THEN ALTER TABLE public.crm_deals DROP COLUMN last_event_at CASCADE; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.uq_crm_deals_origem_externa') IS NOT NULL THEN DROP INDEX public.uq_crm_deals_origem_externa; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.idx_crm_deal_events_deal') IS NOT NULL THEN DROP INDEX public.idx_crm_deal_events_deal; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.crm_valor_do_evento(jsonb,text[])') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.crm_valor_do_evento(jsonb,text[]) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.apply_crm_deal_event(text,text,jsonb,uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.apply_crm_deal_event(text,text,jsonb,uuid) RESTRICT'; END IF; END $volta$;
DROP TABLE IF EXISTS public.crm_deal_events CASCADE;

COMMIT;
