-- volta de 20261226120500_fe030_vendas_reais_por_produto.sql

\set ON_ERROR_STOP on

BEGIN;

DROP MATERIALIZED VIEW IF EXISTS public.mv_vendas_por_produto CASCADE;
DO $volta$ BEGIN IF to_regclass('public.mv_vendas_por_produto_pk') IS NOT NULL THEN DROP INDEX public.mv_vendas_por_produto_pk; END IF; END $volta$;
DO $volta$ BEGIN IF to_regclass('public.mv_vendas_por_produto_unidades_idx') IS NOT NULL THEN DROP INDEX public.mv_vendas_por_produto_unidades_idx; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.produto_e_mais_vendido(uuid)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.produto_e_mais_vendido(uuid) RESTRICT'; END IF; END $volta$;
DO $volta$ BEGIN IF to_regprocedure('public.refresh_mv_vendas_por_produto(boolean)') IS NOT NULL THEN EXECUTE 'DROP FUNCTION public.refresh_mv_vendas_por_produto(boolean) RESTRICT'; END IF; END $volta$;

COMMIT;
