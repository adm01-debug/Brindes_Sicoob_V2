/**
 * SIC-046: desdobramento da consolidação de orçamentos em pedidos.
 * A RPC `dispatch_sicoob_quote_consolidation` converte cada orçamento do grupo
 * via `convert_quote_to_sicoob_order` e despacha o lote; o retorno diz o que
 * entrou e o que falhou.
 */
import { supabase } from '@/integrations/supabase/client';

export interface ConsolidatedOrder {
  order_id: string;
  order_number: string | null;
  quote_number: string | null;
}

export interface ConsolidationFailure {
  quote_id: string;
  quote_number: string | null;
  error: string;
}

export interface DispatchResult {
  status: 'consolidated' | 'aguardando_destinos';
  reason?: string;
  orders: ConsolidatedOrder[];
  failed: ConsolidationFailure[];
}

export async function dispatchQuoteConsolidation(
  consolidationId: string,
  dispatch = true,
): Promise<DispatchResult> {
  const { data, error } = await supabase.rpc('dispatch_sicoob_quote_consolidation', {
    p_consolidation_id: consolidationId,
    p_dispatch: dispatch,
  });
  if (error) throw new Error(error.message);
  const result = (data ?? {}) as Partial<DispatchResult>;
  return {
    status: result.status === 'consolidated' ? 'consolidated' : 'aguardando_destinos',
    reason: result.reason,
    orders: result.orders ?? [],
    failed: result.failed ?? [],
  };
}

export const CONSOLIDATION_CONVERTED_EVENT = 'quote-consolidation:converted';