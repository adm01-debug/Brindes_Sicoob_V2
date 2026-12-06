import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { requireOrderId } from '@/hooks/orders/require-order-id';

export const ORDER_LOGISTICS_TRACKING_KEY = 'order-logistics-tracking';

const COLUNAS =
  'id, tracking_code, carrier, carrier_url, estimated_delivery, actual_delivery_at, recipient_name, weight_kg, volumes, notes, updated_at';

export interface OrderLogisticsTracking {
  id: string;
  tracking_code: string | null;
  carrier: string | null;
  carrier_url: string | null;
  estimated_delivery: string | null;
  actual_delivery_at: string | null;
  recipient_name: string | null;
  weight_kg: number | null;
  volumes: number | null;
  notes: string | null;
  updated_at: string;
}

export interface SaveOrderLogisticsTrackingInput {
  recipientName: string | null;
  weightKg: number | null;
  volumes: number | null;
  carrierUrl: string | null;
  notes: string | null;
}

/**
 * A RLS de order_logistics_tracking exige is_order_owner_or_admin; a aba Logística
 * abre para quem gerencia o pedido, mas a interseção não é exata — a negação precisa
 * virar frase em vez de código do Postgres.
 */
export function mensagemDeFalhaNaEntrega(error: unknown): string {
  const codigo = (error as { code?: string } | null)?.code;
  if (codigo === '42501') {
    return 'Seu perfil não tem permissão para editar os detalhes de entrega deste pedido.';
  }
  return error instanceof Error ? error.message : 'Não foi possível salvar os detalhes de entrega.';
}

/**
 * Não há índice único em order_id: a leitura pega o registro mais recente em vez de
 * estourar se um dia existir mais de um.
 */
async function buscarDetalhes(orderId: string): Promise<OrderLogisticsTracking | null> {
  const { data, error } = await supabase
    .from('order_logistics_tracking')
    .select(COLUNAS)
    .eq('order_id', orderId)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return (data ?? null) as OrderLogisticsTracking | null;
}

async function salvarDetalhes(
  orderId: string,
  input: SaveOrderLogisticsTrackingInput,
): Promise<OrderLogisticsTracking> {
  const atual = await buscarDetalhes(orderId);
  const campos = {
    recipient_name: input.recipientName,
    weight_kg: input.weightKg,
    volumes: input.volumes,
    carrier_url: input.carrierUrl,
    notes: input.notes,
  };
  if (atual) {
    const { data, error } = await supabase
      .from('order_logistics_tracking')
      .update(campos)
      .eq('id', atual.id)
      .select(COLUNAS)
      .single();
    if (error) throw error;
    return data as OrderLogisticsTracking;
  }
  const { data: sessao } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from('order_logistics_tracking')
    .insert({ order_id: orderId, ...campos, created_by: sessao?.user?.id ?? null })
    .select(COLUNAS)
    .single();
  if (error) throw error;
  return data as OrderLogisticsTracking;
}

export function useOrderLogisticsTracking(orderId?: string) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [ORDER_LOGISTICS_TRACKING_KEY, orderId],
    queryFn: () => buscarDetalhes(requireOrderId(orderId)),
    enabled: Boolean(orderId),
  });

  const saveTracking = useMutation({
    mutationFn: (input: SaveOrderLogisticsTrackingInput) =>
      salvarDetalhes(requireOrderId(orderId), input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [ORDER_LOGISTICS_TRACKING_KEY, orderId] });
      toast.success('Detalhes de entrega salvos');
    },
    onError: (error) => {
      toast.error(mensagemDeFalhaNaEntrega(error));
    },
  });

  return {
    tracking: query.data ?? null,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
    saveTracking,
  };
}
