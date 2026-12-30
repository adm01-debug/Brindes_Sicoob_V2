-- volta de 20261231200000_pla_t085_prazo_e_responsavel_da_ocorrencia.sql

\set ON_ERROR_STOP on

BEGIN;

DROP TRIGGER IF EXISTS "sicoob_order_incidents_prazo_before_write" ON public.sicoob_order_incidents;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='sicoob_order_incidents' AND column_name='responsavel_id') THEN ALTER TABLE public.sicoob_order_incidents DROP COLUMN responsavel_id CASCADE; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='sicoob_order_incidents' AND column_name='prazo_em') THEN ALTER TABLE public.sicoob_order_incidents DROP COLUMN prazo_em CASCADE; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='sicoob_order_incidents' AND column_name='alerta_prazo_em') THEN ALTER TABLE public.sicoob_order_incidents DROP COLUMN alerta_prazo_em CASCADE; END IF; END $volta$;
DROP INDEX IF EXISTS public.sicoob_order_incidents_responsavel_idx CASCADE;
DROP INDEX IF EXISTS public.sicoob_order_incidents_prazo_idx CASCADE;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='sicoob_assign_order_incident' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'sicoob_assign_order_incident', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='sicoob_order_incidents_em_atraso' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'sicoob_order_incidents_em_atraso', a); END LOOP; END $volta$;
DROP FUNCTION IF EXISTS public.sicoob_order_incident_prazo_before_write() CASCADE;
DROP FUNCTION IF EXISTS public.sicoob_assign_order_incident(uuid,uuid,timestamptz) CASCADE;
DROP FUNCTION IF EXISTS public.sicoob_order_incidents_em_atraso(integer) CASCADE;

COMMIT;
