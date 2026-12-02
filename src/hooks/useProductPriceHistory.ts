/**
 * Serie de precos de um produto para o grafico da pagina de detalhe.
 *
 * A tabela `price_history` ja era populada e lida pelo sparkline do comparador
 * (`components/compare/PriceSparkline.tsx`), mas o grafico completo
 * (`components/products/PriceHistoryChart.tsx`) nunca foi ligado em lugar
 * nenhum: o vendedor nao tinha como argumentar com a tendencia de preco.
 */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { PricePoint } from "@/components/products/PriceHistoryChart";

const PRICE_HISTORY_DAYS = 180;
const PRICE_HISTORY_LIMIT = 180;

function toPricePoints(rows: ReadonlyArray<{ recorded_at: string; price: number | string | null }> | null) {
  return (rows ?? []).map((row) => ({
    date: new Date(row.recorded_at).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
    price: Number(row.price ?? 0),
  }));
}

export function useProductPriceHistory(productId: string | undefined) {
  return useQuery({
    queryKey: ["product-price-history", productId],
    enabled: Boolean(productId),
    staleTime: 10 * 60 * 1000,
    queryFn: async (): Promise<PricePoint[]> => {
      if (!productId) return [];
      const since = new Date(Date.now() - PRICE_HISTORY_DAYS * 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from("price_history")
        .select("recorded_at,price")
        .eq("product_id", productId)
        .gte("recorded_at", since)
        .order("recorded_at", { ascending: true })
        .limit(PRICE_HISTORY_LIMIT);

      // Falha de consulta nao pode virar "sem historico": o grafico tem estado de
      // erro proprio, com botao de tentar de novo.
      if (error) throw error;
      return toPricePoints(data);
    },
  });
}
