-- volta de 20261226120500_fe030_vendas_reais_por_produto.sql

\set ON_ERROR_STOP on

BEGIN;

DROP MATERIALIZED VIEW IF EXISTS public.mv_vendas_por_produto CASCADE;
DROP INDEX IF EXISTS public.mv_vendas_por_produto_pk CASCADE;
DROP INDEX IF EXISTS public.mv_vendas_por_produto_unidades_idx CASCADE;
DROP FUNCTION IF EXISTS public.produto_e_mais_vendido(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.refresh_mv_vendas_por_produto(boolean) CASCADE;

COMMIT;
