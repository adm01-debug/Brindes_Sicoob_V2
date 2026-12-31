import { useAuth } from "@/contexts/AuthContext";

interface QuoteMargin {
  profit: number | null;
  marginPercent: number | null;
}

/**
 * Lucro e margem são do fornecedor: o editor também é aberto por quem compra
 * (gerente de PA, gestor de compras), que não pode vê-los. Sem o papel interno
 * devolve vazio e o resumo não mostra o bloco nem o aviso.
 */
export function useInternalMargin({ profit, marginPercent }: QuoteMargin): Partial<QuoteMargin> {
  const { isVendedor, isSupervisor, isDev } = useAuth();
  if (!isVendedor && !isSupervisor && !isDev) return {};
  return { profit, marginPercent };
}
