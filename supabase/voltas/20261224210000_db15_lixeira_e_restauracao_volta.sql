-- volta de 20261224210000_db15_lixeira_e_restauracao.sql

\set ON_ERROR_STOP on

BEGIN;

DROP TRIGGER IF EXISTS "sync_profiles_is_active" ON public.profiles;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='listar_orcamentos_excluidos' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'listar_orcamentos_excluidos', a); END LOOP; END $volta$;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='restaurar_orcamento_excluido' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'restaurar_orcamento_excluido', a); END LOOP; END $volta$;
DROP FUNCTION IF EXISTS public.listar_orcamentos_excluidos(integer) CASCADE;
DROP FUNCTION IF EXISTS public.restaurar_orcamento_excluido(uuid) CASCADE;

COMMIT;
