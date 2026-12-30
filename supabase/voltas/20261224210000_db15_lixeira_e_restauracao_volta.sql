-- volta de 20261224210000_db15_lixeira_e_restauracao.sql

\set ON_ERROR_STOP on

BEGIN;

DROP TRIGGER IF EXISTS "sync_profiles_is_active" ON public.profiles;
DO $volta$ BEGIN IF to_regprocedure('public.listar_orcamentos_excluidos(integer)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.listar_orcamentos_excluidos(integer) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.restaurar_orcamento_excluido(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.restaurar_orcamento_excluido(uuid) RESTRICT'; END IF; END $volta$;

COMMIT;
