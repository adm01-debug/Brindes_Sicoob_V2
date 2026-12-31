-- FE-030: selo "Mais vendido" com base real.
--
-- Antes: `bestseller` era so curadoria manual (`is_bestseller` com expiracao);
-- nenhuma venda alimentava o selo, e o vendedor podia repassar ao cliente um
-- "produto mais vendido" sem base. A coluna errada ja foi corrigida e travada
-- por `tests/components/selo-mais-vendido-sai-de-is-bestseller.test.tsx`; o que
-- faltava era a origem do dado. Esta migration cria essa origem.
--
-- Fonte: `sicoob_order_items` (itens reais) cruzado com `sicoob_orders`.
-- So entra pedido que chegou a ser entregue/concluido: pedido cancelado ou
-- rejeitado nao e venda. A janela e de 180 dias, renovada pelo refresh.

CREATE MATERIALIZED VIEW IF NOT EXISTS public.mv_vendas_por_produto AS
SELECT
  oi.product_id,
  sum(oi.quantity)::bigint            AS unidades_vendidas,
  count(DISTINCT oi.order_id)::bigint AS pedidos,
  max(o.created_at)                   AS ultima_venda_em
FROM public.sicoob_order_items oi
JOIN public.sicoob_orders o ON o.id = oi.order_id
WHERE oi.product_id IS NOT NULL
  AND o.status IN ('delivered', 'completed')
  AND o.created_at >= now() - interval '180 days'
GROUP BY oi.product_id
WITH NO DATA;

CREATE UNIQUE INDEX IF NOT EXISTS mv_vendas_por_produto_pk
  ON public.mv_vendas_por_produto (product_id);

CREATE INDEX IF NOT EXISTS mv_vendas_por_produto_unidades_idx
  ON public.mv_vendas_por_produto (unidades_vendidas DESC);

REVOKE ALL ON public.mv_vendas_por_produto FROM PUBLIC, anon;
GRANT SELECT ON public.mv_vendas_por_produto TO authenticated, service_role;

COMMENT ON MATERIALIZED VIEW public.mv_vendas_por_produto IS
  'FE-030: unidades vendidas por produto nos ultimos 180 dias, contando apenas pedidos delivered/completed. Alimenta o selo "Mais vendido" com venda real em vez de curadoria manual.';

-- Leitura para a tela: "este produto vendeu o suficiente para merecer o selo?"
-- Limiar explicito e um unico lugar: >= 10 unidades no periodo.
CREATE OR REPLACE FUNCTION public.produto_e_mais_vendido(p_product_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT unidades_vendidas >= 10
       FROM public.mv_vendas_por_produto
      WHERE product_id = p_product_id),
    false
  );
$$;

REVOKE ALL ON FUNCTION public.produto_e_mais_vendido(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.produto_e_mais_vendido(uuid) TO authenticated, service_role;

COMMENT ON FUNCTION public.produto_e_mais_vendido(uuid) IS
  'FE-030: true quando o produto vendeu >= 10 unidades nos ultimos 180 dias (pedidos delivered/completed).';

CREATE OR REPLACE FUNCTION public.refresh_mv_vendas_por_produto(p_concorrente boolean DEFAULT true)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- CONCURRENTLY exige a MV ja populada uma vez; a primeira carga e simples.
  IF p_concorrente THEN
    REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_vendas_por_produto;
  ELSE
    REFRESH MATERIALIZED VIEW public.mv_vendas_por_produto;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.refresh_mv_vendas_por_produto(boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_mv_vendas_por_produto(boolean) TO service_role;

COMMENT ON FUNCTION public.refresh_mv_vendas_por_produto(boolean) IS
  'FE-030: recalcula as vendas por produto. Agendado em pg_cron (diario) por esta migration.';

-- Primeira carga fora do CONCURRENTLY (a MV nasce WITH NO DATA).
SELECT public.refresh_mv_vendas_por_produto(false);

-- Renovacao diaria: a janela de 180 dias anda com o calendario, entao a MV
-- precisa ser recalculada mesmo em dia sem venda nova. 03:47 fica fora da
-- janela dos crons de limpeza (03:23) e dos watchers (04:17).
DO $fe030$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'fe030-vendas-por-produto') THEN
      PERFORM cron.unschedule('fe030-vendas-por-produto');
    END IF;
    PERFORM cron.schedule(
      'fe030-vendas-por-produto',
      '47 3 * * *',
      'SELECT public.refresh_mv_vendas_por_produto();'
    );
  END IF;
END;
$fe030$;
