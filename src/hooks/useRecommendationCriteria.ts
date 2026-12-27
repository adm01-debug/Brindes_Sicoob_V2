/**
 * Busca os dados dos critérios exibidos nas recomendações (PLB-06). Consulta com
 * erro apenas deixa o respectivo selo de fora; o carrossel continua.
 */
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { recommendationCriteria, type CriteriaProduct } from "@/lib/recommendation-criteria";

/** Pedidos que viraram compra: rascunho, em aprovação, rejeitado e cancelado não contam. */
const PURCHASED_STATUSES = ["confirmed", "logistic", "in_production", "in_separation", "in_transit", "delivered", "completed"];

/** Itens já comprados entre os candidatos, limitados aos pedidos que a RLS deixa o usuário ler. */
async function fetchPurchasedItems(ids: string[], skus: string[]) {
  const query = (column: "product_id" | "product_sku", values: string[]) => supabase
    .from("sicoob_order_items")
    .select("product_id, product_sku, sicoob_orders!inner(status)")
    .in("sicoob_orders.status", PURCHASED_STATUSES)
    .in(column, values);
  const results = await Promise.all([
    query("product_id", ids),
    ...(skus.length ? [query("product_sku", skus)] : []),
  ]);
  return results.flatMap(({ data, error }) => {
    if (error) throw error;
    return data ?? [];
  });
}

export function useRecommendationCriteria(products: readonly CriteriaProduct[], reference?: CriteriaProduct) {
  const { user } = useAuth();
  const ids = products.map((product) => product.id);
  const skus = products.flatMap((product) => (product.sku ? [product.sku] : []));

  const purchases = useQuery({
    // O resultado depende da RLS: o usuário na chave impede reaproveitar o cache de outro login.
    queryKey: ["recommendation-purchases", user?.id, ids, skus],
    queryFn: () => fetchPurchasedItems(ids, skus),
    enabled: Boolean(user?.id) && ids.length > 0,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  const context = {
    reference,
    purchasedIds: new Set(purchases.data?.flatMap((item) => (item.product_id ? [item.product_id] : []))),
    purchasedSkus: new Set(purchases.data?.flatMap((item) => (item.product_sku ? [item.product_sku] : []))),
  };

  return new Map(products.map((product) => [product.id, recommendationCriteria(product, context)]));
}
