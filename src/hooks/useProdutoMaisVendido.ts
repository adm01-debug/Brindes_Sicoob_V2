/**
 * useProdutoMaisVendido — FE-030.
 *
 * O selo "Mais Vendido" tem duas origens válidas:
 *  1. curadoria do catálogo (`is_bestseller`, com validade) — já vem no produto;
 *  2. venda real: `produto_e_mais_vendido(id)` lê a view materializada
 *     `mv_vendas_por_produto` (pedidos `delivered`/`completed` nos últimos 180 dias).
 *
 * As duas se somam: a curadoria pode promover um produto, e a venda real
 * qualifica outro sem depender de ninguém marcar nada na mão.
 */
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

interface MaisVendidoRpcClient {
  rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }>;
}

export function useProdutoMaisVendido(productId: string | null | undefined): boolean {
  const [porVendaReal, setPorVendaReal] = useState(false);

  useEffect(() => {
    setPorVendaReal(false);
    if (!productId) return;
    let cancelado = false;

    void (async () => {
      const cliente = supabase as unknown as MaisVendidoRpcClient;
      const { data, error } = await cliente.rpc("produto_e_mais_vendido", { p_product_id: productId });
      if (cancelado || error) return;
      setPorVendaReal(data === true);
    })();

    return () => {
      cancelado = true;
    };
  }, [productId]);

  return porVendaReal;
}
