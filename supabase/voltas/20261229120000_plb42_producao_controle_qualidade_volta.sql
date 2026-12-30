-- volta de 20261229120000_plb42_producao_controle_qualidade.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "sicoob_production_batches_read" ON public.sicoob_production_batches;
DROP TRIGGER IF EXISTS "trg_sicoob_production_batches_updated_at" ON public.sicoob_production_batches;
DROP INDEX IF EXISTS public.idx_sicoob_production_batches_order CASCADE;
DROP INDEX IF EXISTS public.ux_sicoob_production_batches_aberto CASCADE;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='open_sicoob_production_batch' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'open_sicoob_production_batch', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='confirm_sicoob_production_batch_material' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'confirm_sicoob_production_batch_material', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='record_sicoob_production_batch' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'record_sicoob_production_batch', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='inspect_sicoob_production_batch' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'inspect_sicoob_production_batch', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='cancel_sicoob_production_batch' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'cancel_sicoob_production_batch', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='list_sicoob_production_batches' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'list_sicoob_production_batches', a); END LOOP; END $volta$;
DROP FUNCTION IF EXISTS public.plb42_arte_aprovada_vigente(uuid,uuid) CASCADE;
DROP FUNCTION IF EXISTS public.open_sicoob_production_batch(uuid,uuid,text,text,text,integer) CASCADE;
DROP FUNCTION IF EXISTS public.confirm_sicoob_production_batch_material(uuid,text,text) CASCADE;
DROP FUNCTION IF EXISTS public.record_sicoob_production_batch(uuid,integer,integer) CASCADE;
DROP FUNCTION IF EXISTS public.inspect_sicoob_production_batch(uuid,boolean,text) CASCADE;
DROP FUNCTION IF EXISTS public.cancel_sicoob_production_batch(uuid,text) CASCADE;
DROP FUNCTION IF EXISTS public.list_sicoob_production_batches(uuid) CASCADE;
DROP TABLE IF EXISTS public.sicoob_production_batches CASCADE;

COMMIT;
