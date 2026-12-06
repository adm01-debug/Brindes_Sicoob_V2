/**
 * Histórico de recebimentos de uma alocação (`sicoob_delivery_receipt_events`).
 *
 * A RPC `record_sicoob_delivery_receipt` grava um evento imutável por
 * lançamento, mas a tela de agregados só exibia os acumulados da alocação
 * (recebidas/avariadas/faltantes). Em disputa com o fornecedor a prova é o
 * evento: quem recebeu, quando e qual foi a observação da divergência.
 */
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface DeliveryReceiptEvent {
  id: string;
  received_quantity: number;
  damaged_quantity: number;
  missing_quantity: number;
  notes: string | null;
  received_at: string;
  received_by: string;
  received_by_name: string;
}

export const DELIVERY_RECEIPT_EVENTS_KEY = 'sicoob-delivery-receipt-events';

const COLUNAS =
  'id, received_quantity, damaged_quantity, missing_quantity, notes, received_at, received_by';

export async function buscarRecebimentosDaAlocacao(
  allocationId: string,
): Promise<DeliveryReceiptEvent[]> {
  const { data, error } = await supabase
    .from('sicoob_delivery_receipt_events')
    .select(COLUNAS)
    .eq('allocation_id', allocationId)
    .order('received_at', { ascending: false });
  if (error) throw new Error(error.message);

  const eventos = data ?? [];
  const ids = [...new Set(eventos.map((evento) => evento.received_by).filter(Boolean))];
  const nomes = new Map<string, string>();
  if (ids.length > 0) {
    // Perfil de outra pessoa pode ser negado pela RLS: o nome é enfeite, a
    // prova do recebimento não depende dele.
    const { data: perfis } = await supabase
      .from('profiles')
      .select('user_id, full_name')
      .in('user_id', ids);
    for (const perfil of perfis ?? []) {
      if (perfil.full_name) nomes.set(perfil.user_id, perfil.full_name);
    }
  }

  return eventos.map((evento) => ({
    ...evento,
    received_by_name: nomes.get(evento.received_by) ?? 'Usuário',
  }));
}

export function useDeliveryReceiptEvents(allocationId: string | null) {
  return useQuery({
    queryKey: [DELIVERY_RECEIPT_EVENTS_KEY, allocationId],
    enabled: Boolean(allocationId),
    queryFn: () => buscarRecebimentosDaAlocacao(allocationId as string),
  });
}
