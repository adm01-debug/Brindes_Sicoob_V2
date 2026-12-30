-- volta de 20261224223000_sic030_catalogo_e_preco_por_cooperativa.sql

\set ON_ERROR_STOP on

BEGIN;

DROP POLICY IF EXISTS "sicoob_catalogo_cooperativa_select" ON public.sicoob_catalogo_cooperativa;
DROP POLICY IF EXISTS "sicoob_catalogo_cooperativa_write" ON public.sicoob_catalogo_cooperativa;
DROP TRIGGER IF EXISTS "sicoob_catalogo_cooperativa_updated_at" ON public.sicoob_catalogo_cooperativa;
DROP INDEX IF EXISTS public.sicoob_catalogo_cooperativa_produto_idx CASCADE;
DROP INDEX IF EXISTS public.sicoob_catalogo_cooperativa_bloqueados_idx CASCADE;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='sicoob_catalogo_efetivo' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'sicoob_catalogo_efetivo', a); END LOOP; END $volta$;
DROP FUNCTION IF EXISTS public.sicoob_catalogo_efetivo(uuid) CASCADE;
DROP TABLE IF EXISTS public.sicoob_catalogo_cooperativa CASCADE;

COMMIT;
