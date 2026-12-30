-- volta de 20261226120500_fe030_vendas_reais_por_produto.sql

\set ON_ERROR_STOP on

BEGIN;

DROP MATERIALIZED VIEW IF EXISTS public.mv_vendas_por_produto CASCADE;
DROP INDEX IF EXISTS public.mv_vendas_por_produto_pk CASCADE;
DROP INDEX IF EXISTS public.mv_vendas_por_produto_unidades_idx CASCADE;
DO $volta$ DECLARE a text; BEGIN FOR a IN SELECT pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='produto_e_mais_vendido' LOOP EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM authenticated', 'produto_e_mais_vendido', a); END LOOP; END $volta$;
DROP FUNCTION IF EXISTS public.produto_e_mais_vendido(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.refresh_mv_vendas_por_produto(boolean) CASCADE;

COMMIT;
