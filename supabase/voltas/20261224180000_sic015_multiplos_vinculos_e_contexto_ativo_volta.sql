-- volta de 20261224180000_sic015_multiplos_vinculos_e_contexto_ativo.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "user_unit_links_le_proprios" ON public.user_unit_links;
DROP POLICY IF EXISTS "user_active_unit_le_proprio" ON public.user_active_unit;
DROP INDEX IF EXISTS public.user_unit_links_unico_idx CASCADE;
DROP INDEX IF EXISTS public.user_unit_links_user_idx CASCADE;
DROP INDEX IF EXISTS public.user_unit_links_coop_idx CASCADE;
DROP FUNCTION IF EXISTS public.current_user_cooperativa_id() CASCADE;
DROP FUNCTION IF EXISTS public.current_user_pa_id() CASCADE;
DROP FUNCTION IF EXISTS public.switch_active_unit(uuid,uuid) CASCADE;
DROP TABLE IF EXISTS public.user_unit_links CASCADE;
DROP TABLE IF EXISTS public.user_active_unit CASCADE;

COMMIT;
