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
DO $volta$ BEGIN IF to_regprocedure('public.sic014_pode_gerir_carteira(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sic014_pode_gerir_carteira(uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.tg_sic014_carteira_updated_at()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.tg_sic014_carteira_updated_at() RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.tg_sic014_valida_vinculo()') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.tg_sic014_valida_vinculo() RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sic014_actor_is_carteira_of(uuid,uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sic014_actor_is_carteira_of(uuid,uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_actor_can_manage_fulfillment(uuid,uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_actor_can_manage_fulfillment(uuid,uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.atribuir_pa_ao_vendedor(uuid,uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.atribuir_pa_ao_vendedor(uuid,uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.remover_pa_do_vendedor(uuid,uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.remover_pa_do_vendedor(uuid,uuid) RESTRICT'; END IF; END $volta$;
DROP TABLE IF EXISTS public.sicoob_carteira_vendedor CASCADE;

COMMIT;
