-- ADM-40 — tendência setorial com dado real.
--
-- `get_industry_top_products` devolvia só o agregado da janela atual: o hook
-- tinha de gravar `trend: null` (sem variação medida). Este RPC acrescenta a
-- janela imediatamente anterior de mesmo tamanho, por produto, para que a UI
-- possa comparar 90 dias atuais contra os 90 anteriores.
--
-- A assinatura existente (text[], integer, integer) é preservada: quem já chama
-- continua chamando. As colunas novas entram no fim do RETURNS TABLE, e o
-- consumidor lê por nome.
-- `CREATE OR REPLACE` nao troca assinatura de RETURNS TABLE: a funcao precisa
-- cair antes. O consumidor unico e `useIndustryTrends`, que le por nome.
DROP FUNCTION IF EXISTS public.get_industry_top_products(text[], integer, integer);

CREATE FUNCTION public.get_industry_top_products(
  _company_ids text[],
  _days integer DEFAULT 90,
  _limit integer DEFAULT 1000
)
RETURNS TABLE (
  product_id text,
  product_name text,
  product_image_url text,
  total_quantity bigint,
  unique_clients bigint,
  unique_sellers bigint,
  total_revenue numeric,
  avg_unit_price numeric,
  previous_quantity bigint,
  previous_clients bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH janela AS (
    SELECT
      GREATEST(_days, 1) AS dias,
      now() - (GREATEST(_days, 1) || ' days')::interval AS inicio_atual
  ),
  base AS (
    SELECT
      qi.product_id,
      qi.product_name,
      qi.product_image_url,
      qi.quantity,
      qi.subtotal,
      qi.unit_price,
      q.client_id,
      q.seller_id,
      q.created_at
    FROM public.quote_items qi
    JOIN public.quotes q ON q.id = qi.quote_id
    CROSS JOIN janela j
    WHERE q.client_id = ANY(_company_ids)
      AND q.status IN ('sent','viewed','approved','converted','pending_approval')
      AND q.created_at >= j.inicio_atual - (j.dias || ' days')::interval
      AND auth.uid() IS NOT NULL
  ),
  atual AS (
    SELECT b.*
    FROM base b, janela j
    WHERE b.created_at >= j.inicio_atual
  ),
  anterior AS (
    SELECT b.product_id, b.quantity, b.client_id
    FROM base b, janela j
    WHERE b.created_at < j.inicio_atual
  ),
  agg_atual AS (
    SELECT
      a.product_id,
      a.product_name,
      MAX(a.product_image_url) AS product_image_url,
      SUM(a.quantity)::bigint AS total_quantity,
      COUNT(DISTINCT a.client_id)::bigint AS unique_clients,
      COUNT(DISTINCT a.seller_id)::bigint AS unique_sellers,
      SUM(COALESCE(a.subtotal, a.quantity * a.unit_price))::numeric AS total_revenue,
      AVG(a.unit_price)::numeric AS avg_unit_price
    FROM atual a
    GROUP BY a.product_id, a.product_name
  ),
  agg_anterior AS (
    SELECT
      p.product_id,
      SUM(p.quantity)::bigint AS previous_quantity,
      COUNT(DISTINCT p.client_id)::bigint AS previous_clients
    FROM anterior p
    GROUP BY p.product_id
  )
  SELECT
    agg_atual.product_id,
    agg_atual.product_name,
    agg_atual.product_image_url,
    agg_atual.total_quantity,
    agg_atual.unique_clients,
    agg_atual.unique_sellers,
    agg_atual.total_revenue,
    agg_atual.avg_unit_price,
    COALESCE(agg_anterior.previous_quantity, 0)::bigint AS previous_quantity,
    COALESCE(agg_anterior.previous_clients, 0)::bigint AS previous_clients
  FROM agg_atual
  LEFT JOIN agg_anterior ON agg_anterior.product_id IS NOT DISTINCT FROM agg_atual.product_id
  ORDER BY agg_atual.total_quantity DESC, agg_atual.unique_clients DESC
  LIMIT GREATEST(_limit, 1);
$$;

GRANT EXECUTE ON FUNCTION public.get_industry_top_products(text[], integer, integer) TO authenticated;

COMMENT ON FUNCTION public.get_industry_top_products IS
  'BI: top produtos orcados para empresas do mesmo ramo. Traz a janela atual (_days) e a anterior de mesmo tamanho (previous_*) para que a tendencia seja medida, nao estimada.';
