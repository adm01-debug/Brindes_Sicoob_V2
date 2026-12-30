-- volta de 20261225140000_sic014_carteira_do_vendedor.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "sicoob_carteira_vendedor_select" ON public.sicoob_carteira_vendedor;
DROP POLICY IF EXISTS "sicoob_carteira_vendedor_write" ON public.sicoob_carteira_vendedor;
DROP POLICY IF EXISTS "sicoob_carteira_vendedor_update" ON public.sicoob_carteira_vendedor;
DROP POLICY IF EXISTS "sicoob_carteira_vendedor_delete" ON public.sicoob_carteira_vendedor;
DROP TRIGGER IF EXISTS "tg_sic014_carteira_updated_at" ON public.sicoob_carteira_vendedor;
DROP TRIGGER IF EXISTS "tg_sic014_valida_vinculo" ON public.sicoob_carteira_vendedor;
DROP INDEX IF EXISTS public.idx_sic014_carteira_cooperativa CASCADE;
DROP INDEX IF EXISTS public.idx_sic014_carteira_pa CASCADE;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='sic014_pode_gerir_carteira' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'sic014_pode_gerir_carteira', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='sic014_actor_is_carteira_of' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'sic014_actor_is_carteira_of', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='sicoob_actor_can_manage_fulfillment' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'sicoob_actor_can_manage_fulfillment', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='atribuir_pa_ao_vendedor' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'atribuir_pa_ao_vendedor', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='remover_pa_do_vendedor' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'remover_pa_do_vendedor', a); END LOOP; END $volta$;
DROP FUNCTION IF EXISTS public.sic014_pode_gerir_carteira(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.tg_sic014_carteira_updated_at() CASCADE;
DROP FUNCTION IF EXISTS public.tg_sic014_valida_vinculo() CASCADE;
DROP FUNCTION IF EXISTS public.sic014_actor_is_carteira_of(uuid,uuid) CASCADE;
DROP FUNCTION IF EXISTS public.sicoob_actor_can_manage_fulfillment(uuid,uuid) CASCADE;
DROP FUNCTION IF EXISTS public.atribuir_pa_ao_vendedor(uuid,uuid) CASCADE;
DROP FUNCTION IF EXISTS public.remover_pa_do_vendedor(uuid,uuid) CASCADE;
DROP TABLE IF EXISTS public.sicoob_carteira_vendedor CASCADE;

COMMIT;
