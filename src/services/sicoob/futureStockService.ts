import { supabase } from "@/integrations/supabase/client";

/**
 * Previsão de reposição registrada internamente (compra, produção ou
 * transferência). Complementa a previsão que vem do catálogo externo
 * (variant_supplier_sources.next_quantity_*), que só cobre o que o fornecedor
 * informa — esta cobre o que a Promo sabe e o fornecedor não publica.
 */
export type OrigemDaPrevisao = "purchase_order" | "production" | "transfer" | "manual";

export type StatusDaPrevisao =
  | "pending"
  | "confirmed"
  | "in_transit"
  | "partial"
  | "completed"
  | "cancelled";

export interface PrevisaoDeEstoque {
  id: string;
  product_id: string;
  product_name: string;
  product_sku: string;
  variant_id: string | null;
  color_name: string | null;
  variant_sku: string | null;
  expected_quantity: number;
  expected_date: string;
  order_date: string | null;
  source: OrigemDaPrevisao;
  source_reference: string | null;
  status: StatusDaPrevisao;
  supplier_name: string | null;
  notes: string | null;
  created_at: string;
}

export type NovaPrevisaoDeEstoque = Pick<
  PrevisaoDeEstoque,
  | "product_id"
  | "product_name"
  | "product_sku"
  | "expected_quantity"
  | "expected_date"
  | "source"
> &
  Partial<
    Pick<
      PrevisaoDeEstoque,
      | "variant_id"
      | "color_name"
      | "variant_sku"
      | "order_date"
      | "source_reference"
      | "supplier_name"
      | "notes"
    >
  >;

export const ROTULO_DA_ORIGEM: Record<OrigemDaPrevisao, string> = {
  purchase_order: "Pedido de compra",
  production: "Produção",
  transfer: "Transferência",
  manual: "Manual",
};

export const ROTULO_DO_STATUS: Record<StatusDaPrevisao, string> = {
  pending: "Pendente",
  confirmed: "Confirmada",
  in_transit: "Em trânsito",
  partial: "Parcial",
  completed: "Concluída",
  cancelled: "Cancelada",
};

/** Status que ainda somam estoque futuro — os demais são previsão morta. */
export const STATUS_ABERTOS: StatusDaPrevisao[] = [
  "pending",
  "confirmed",
  "in_transit",
  "partial",
];

export interface ResumoDaPrevisao {
  quantidade: number;
  proximaData: string | null;
  quantidadeAtrasada: number;
}

/**
 * Soma o que ainda vai entrar. Previsão vencida e ainda pendente conta como
 * atrasada: o estoque não chegou na data prometida, e esconder isso do vendedor
 * faria ele prometer de novo a mesma data.
 */
export function resumirPrevisoes(
  previsoes: PrevisaoDeEstoque[],
  hoje: Date = new Date(),
): ResumoDaPrevisao {
  const abertas = previsoes.filter((p) => STATUS_ABERTOS.includes(p.status));
  const limite = hoje.getTime();
  let quantidadeAtrasada = 0;
  let proximaData: string | null = null;

  for (const previsao of abertas) {
    const data = new Date(previsao.expected_date).getTime();
    if (Number.isNaN(data)) continue;
    if (data < limite) {
      quantidadeAtrasada += previsao.expected_quantity;
      continue;
    }
    if (proximaData === null || data < new Date(proximaData).getTime()) {
      proximaData = previsao.expected_date;
    }
  }

  return {
    quantidade: abertas.reduce((total, p) => total + p.expected_quantity, 0),
    proximaData,
    quantidadeAtrasada,
  };
}

export const futureStockService = {
  async listarDoProduto(productId: string): Promise<PrevisaoDeEstoque[]> {
    const { data, error } = await supabase
      .from("future_stock_entries" as never)
      .select(
        "id,product_id,product_name,product_sku,variant_id,color_name,variant_sku,expected_quantity,expected_date,order_date,source,source_reference,status,supplier_name,notes,created_at",
      )
      .eq("product_id" as never, productId as never)
      .order("expected_date" as never, { ascending: true })
      .limit(200);
    if (error) throw error;
    return (data ?? []) as unknown as PrevisaoDeEstoque[];
  },

  async listarAbertas(): Promise<PrevisaoDeEstoque[]> {
    const { data, error } = await supabase
      .from("future_stock_entries" as never)
      .select(
        "id,product_id,product_name,product_sku,variant_id,color_name,variant_sku,expected_quantity,expected_date,order_date,source,source_reference,status,supplier_name,notes,created_at",
      )
      .in("status" as never, STATUS_ABERTOS as never)
      .order("expected_date" as never, { ascending: true })
      .limit(500);
    if (error) throw error;
    return (data ?? []) as unknown as PrevisaoDeEstoque[];
  },

  async registrar(previsao: NovaPrevisaoDeEstoque): Promise<void> {
    const { data: sessao } = await supabase.auth.getUser();
    const { error } = await supabase
      .from("future_stock_entries" as never)
      .insert({
        ...previsao,
        created_by: sessao?.user?.id ?? null,
        updated_by: sessao?.user?.id ?? null,
      } as never);
    if (error) throw error;
  },

  async alterarStatus(id: string, status: StatusDaPrevisao): Promise<void> {
    const { data: sessao } = await supabase.auth.getUser();
    const { error } = await supabase
      .from("future_stock_entries" as never)
      .update({ status, updated_by: sessao?.user?.id ?? null } as never)
      .eq("id" as never, id as never);
    if (error) throw error;
  },
};
