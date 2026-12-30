-- volta de 20261231200000_pla_t085_prazo_e_responsavel_da_ocorrencia.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='sicoob_order_incidents' AND t.tgname='sicoob_order_incidents_prazo_before_write') THEN EXECUTE 'DROP TRIGGER "' || replace('sicoob_order_incidents_prazo_before_write','"','""') || '"' || ' ON public.sicoob_order_incidents';END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='sicoob_order_incidents' AND column_name='responsavel_id') THEN ALTER TABLE public.sicoob_order_incidents DROP COLUMN responsavel_id CASCADE; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='sicoob_order_incidents' AND column_name='prazo_em') THEN ALTER TABLE public.sicoob_order_incidents DROP COLUMN prazo_em CASCADE; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='sicoob_order_incidents' AND column_name='alerta_prazo_em') THEN ALTER TABLE public.sicoob_order_incidents DROP COLUMN alerta_prazo_em CASCADE; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.sicoob_order_incidents_responsavel_idx') IS NOT NULL THEN DROP INDEX public.sicoob_order_incidents_responsavel_idx; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.sicoob_order_incidents_prazo_idx') IS NOT NULL THEN DROP INDEX public.sicoob_order_incidents_prazo_idx; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_order_incident_prazo_before_write()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_order_incident_prazo_before_write() RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_assign_order_incident(uuid,uuid,timestamptz)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_assign_order_incident(uuid,uuid,timestamptz) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_order_incidents_em_atraso(integer)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_order_incidents_em_atraso(integer) RESTRICT'; END IF; END $volta$;

COMMIT;
