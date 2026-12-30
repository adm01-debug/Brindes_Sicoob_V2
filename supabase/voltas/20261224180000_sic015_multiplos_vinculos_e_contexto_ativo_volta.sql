-- volta de 20261224180000_sic015_multiplos_vinculos_e_contexto_ativo.sql

\set ON_ERROR_STOP on

BEGIN;

DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='user_unit_links' AND policyname='user_unit_links_le_proprios') THEN EXECUTE 'DROP POLICY "' || replace('user_unit_links_le_proprios','"','""') || '" ON public.user_unit_links'; END IF; END $volta$;
DO $volta$ BEGIN IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='user_active_unit' AND policyname='user_active_unit_le_proprio') THEN EXECUTE 'DROP POLICY "' || replace('user_active_unit_le_proprio','"','""') || '" ON public.user_active_unit'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.user_unit_links_unico_idx') IS NOT NULL THEN DROP INDEX public.user_unit_links_unico_idx; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.user_unit_links_user_idx') IS NOT NULL THEN DROP INDEX public.user_unit_links_user_idx; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.user_unit_links_coop_idx') IS NOT NULL THEN DROP INDEX public.user_unit_links_coop_idx; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.switch_active_unit(uuid,uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.switch_active_unit(uuid,uuid) RESTRICT'; END IF; END $volta$;
DROP TABLE IF EXISTS public.user_unit_links CASCADE;
DROP TABLE IF EXISTS public.user_active_unit CASCADE;

COMMIT;
