import { supabase } from '@/integrations/supabase/client';

export interface OrderItemDistributionBalance {
  order_item_id: string;
  product_name: string;
  quantity: number;
  distributed_quantity: number;
  balance: number;
  destination_count: number;
  furthest_required_date: string | null;
}

export interface OrderItemDestinationInput {
  order_item_id: string;
  pa_id: string;
  destination_name: string;
  address_snapshot: Record<string, unknown>;
  quantity: number;
  required_date: string | null;
  restrictions: string | null;
}

export interface OrderItemDestinationRow extends OrderItemDestinationInput {
  id: string;
  created_at: string;
}

// A migration de `sicoob_order_item_destinations` e das RPCs de distribuicao
// manual por destino (PLB-23/SIC-023) esta aplicada em producao desde 11/12
// (ledger `supabase_migrations`), mas os tipos gerados (`types.ts`) ainda nao
// foram regerados e continuam sem essa tabela/funcoes. Mesmo padrao do
// `campaignService.ts` (PLB-13) e `brandCompetenceService.ts` (PLB-19): uma
// fachada tipada local, em vez de `as any` espalhado. Regenerar `types.ts`
// permite apagar esta fachada.
type DbResult<T> = Promise<{ data: T | null; error: { message: string } | null }>;

interface DestinationSelectChain {
  order(column: string, options?: { ascending?: boolean }): DbResult<OrderItemDestinationRow[]>;
  in(column: string, values: string[]): {
    order(column: string, options?: { ascending?: boolean }): DbResult<OrderItemDestinationRow[]>;
  };
}

interface OrderDistributionDb {
  from(table: 'sicoob_order_item_destinations'): {
    select(columns?: string): DestinationSelectChain;
  };
  rpc(fn: 'distribute_sicoob_order_items', args: { p_order_id: string; p_destinations: OrderItemDestinationInput[] }): DbResult<null>;
  rpc(fn: 'get_sicoob_order_items_distribution_balance', args: { p_order_id: string }): DbResult<OrderItemDistributionBalance[]>;
}

const db = supabase as unknown as OrderDistributionDb;

const DESTINATION_COLUMNS =
  'id, order_item_id, pa_id, destination_name, address_snapshot, quantity, required_date, restrictions, created_at';

export const orderDistributionService = {
  async getBalance(orderId: string): Promise<OrderItemDistributionBalance[]> {
    const { data, error } = await db.rpc('get_sicoob_order_items_distribution_balance', { p_order_id: orderId });
    if (error) throw new Error(error.message);
    return data ?? [];
  },

  async listDestinations(orderItemIds: string[]): Promise<OrderItemDestinationRow[]> {
    if (orderItemIds.length === 0) return [];
    const { data, error } = await db
      .from('sicoob_order_item_destinations')
      .select(DESTINATION_COLUMNS)
      .in('order_item_id', orderItemIds)
      .order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    return data ?? [];
  },

  /** Substitui por completo a distribuicao manual de destinos do pedido. */
  async distribute(orderId: string, destinations: OrderItemDestinationInput[]): Promise<void> {
    const { error } = await db.rpc('distribute_sicoob_order_items', {
      p_order_id: orderId,
      p_destinations: destinations,
    });
    if (error) throw new Error(error.message);
  },
};