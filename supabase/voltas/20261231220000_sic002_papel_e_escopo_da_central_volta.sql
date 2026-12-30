-- volta de 20261231220000_sic002_papel_e_escopo_da_central.sql
\set ON_ERROR_STOP on
BEGIN;

DO $volta$ BEGIN
  IF to_regprocedure('public.sicoob_central_panel(uuid,date,date)') IS NOT NULL THEN
    DROP FUNCTION public.sicoob_central_panel(uuid,date,date) RESTRICT;
  END IF;
END $volta$;

DO $volta$ BEGIN IF to_regprocedure('public.sicoob_actor_manages_central(uuid,uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_actor_manages_central(uuid,uuid) CASCADE'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_central_ids_of(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_central_ids_of(uuid) CASCADE'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_central_member_touch()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_central_member_touch() CASCADE'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_current_actor_is_central()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_current_actor_is_central() CASCADE'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_grant_central_member(uuid,uuid,text)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_grant_central_member(uuid,uuid,text) CASCADE'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_revoke_central_member(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_revoke_central_member(uuid) CASCADE'; END IF; END $volta$;
DROP TABLE IF EXISTS public.sicoob_central_members CASCADE;

COMMIT;
