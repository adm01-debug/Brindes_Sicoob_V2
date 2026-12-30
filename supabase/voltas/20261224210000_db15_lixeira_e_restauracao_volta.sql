-- volta de 20261224210000_db15_lixeira_e_restauracao.sql

\set ON_ERROR_STOP on

BEGIN;

DROP TRIGGER IF EXISTS "sync_profiles_is_active" ON public.profiles;
DROP FUNCTION IF EXISTS public.listar_orcamentos_excluidos(integer) CASCADE;
DROP FUNCTION IF EXISTS public.restaurar_orcamento_excluido(uuid) CASCADE;

COMMIT;
