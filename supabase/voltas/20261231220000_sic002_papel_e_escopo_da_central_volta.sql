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
DROP FUNCTION IF EXISTS public.sicoob_central_member_touch() CASCADE;
DROP FUNCTION IF EXISTS public.sicoob_central_ids_of(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.sicoob_current_actor_is_central() CASCADE;
DROP FUNCTION IF EXISTS public.sicoob_actor_manages_central(uuid,uuid) CASCADE;
DROP FUNCTION IF EXISTS public.sicoob_central_panel(uuid,date) CASCADE;
DROP FUNCTION IF EXISTS public.sicoob_grant_central_member(uuid,uuid,text) CASCADE;
DROP FUNCTION IF EXISTS public.sicoob_revoke_central_member(uuid) CASCADE;
DROP TABLE IF EXISTS public.sicoob_central_members CASCADE;

COMMIT;
