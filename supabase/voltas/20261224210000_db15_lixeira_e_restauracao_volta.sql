-- volta de 20261224210000_db15_lixeira_e_restauracao.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='profiles' AND t.tgname='sync_profiles_is_active') THEN EXECUTE 'DROP TRIGGER "' || replace('sync_profiles_is_active','"','""') || '"' || ' ON public.profiles';END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.listar_orcamentos_excluidos(integer)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.listar_orcamentos_excluidos(integer) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.restaurar_orcamento_excluido(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.restaurar_orcamento_excluido(uuid) RESTRICT'; END IF; END $volta$;

COMMIT;
