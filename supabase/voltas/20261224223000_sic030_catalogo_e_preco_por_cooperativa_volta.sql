-- volta de 20261224223000_sic030_catalogo_e_preco_por_cooperativa.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "sicoob_catalogo_cooperativa_select" ON public.sicoob_catalogo_cooperativa;
DROP POLICY IF EXISTS "sicoob_catalogo_cooperativa_write" ON public.sicoob_catalogo_cooperativa;
DROP TRIGGER IF EXISTS "sicoob_catalogo_cooperativa_updated_at" ON public.sicoob_catalogo_cooperativa;
DROP INDEX IF EXISTS public.sicoob_catalogo_cooperativa_produto_idx CASCADE;
DROP INDEX IF EXISTS public.sicoob_catalogo_cooperativa_bloqueados_idx CASCADE;
DO $volta$ BEGIN IF to_regprocedure('public.sicoob_catalogo_efetivo(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.sicoob_catalogo_efetivo(uuid) RESTRICT'; END IF; END $volta$;
DROP TABLE IF EXISTS public.sicoob_catalogo_cooperativa CASCADE;

COMMIT;
