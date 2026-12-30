-- volta de 20261231220000_sic002_papel_e_escopo_da_central.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "sicoob_central_members_select" ON public.sicoob_central_members;
DROP POLICY IF EXISTS "sicoob_central_members_insert" ON public.sicoob_central_members;
DROP POLICY IF EXISTS "sicoob_central_members_update" ON public.sicoob_central_members;
DROP POLICY IF EXISTS "sicoob_central_members_delete" ON public.sicoob_central_members;
DROP TRIGGER IF EXISTS "sicoob_central_members_touch" ON public.sicoob_central_members;
DROP INDEX IF EXISTS public.uq_sicoob_central_members_ativo CASCADE;
DROP INDEX IF EXISTS public.sicoob_central_members_user_idx CASCADE;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_central_member_touch()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_central_member_touch() RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_central_ids_of(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_central_ids_of(uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_current_actor_is_central()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_current_actor_is_central() RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_actor_manages_central(uuid,uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_actor_manages_central(uuid,uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_central_panel(uuid,date)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_central_panel(uuid,date) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_grant_central_member(uuid,uuid,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_grant_central_member(uuid,uuid,text) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_revoke_central_member(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_revoke_central_member(uuid) RESTRICT'; END IF; END $volta$;
DROP TABLE IF EXISTS public.sicoob_central_members CASCADE;

COMMIT;
