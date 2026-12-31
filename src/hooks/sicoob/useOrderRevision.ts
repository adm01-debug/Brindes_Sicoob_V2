/**
 * PLB-39 — revisão depois da aprovação e cancelamento parcial.
 * Toda escrita passa pelas RPCs `request_/decide_sicoob_order_change`; a tabela
 * é somente leitura para o cliente (RLS por escopo do pedido).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { EscopoRevisao, RevisaoPedido, RevisaoPendente } from '@/lib/sicoob/orderRevision';

const REVISAO_KEY = 'plb39-revisao-pedido';

export function useOrderRevision(orderId: string | null | undefined) {
  return useQuery({
    queryKey: [REVISAO_KEY, orderId],
    enabled: Boolean(orderId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc(
        'get_sicoob_order_change' as never,
        { p_order_id: orderId } as never,
      );
      if (error) throw new Error(error.message);
      const linhas = (data ?? []) as unknown as RevisaoPedido[];
      return linhas[0] ?? null;
    },
  });
}

export function usePendingOrderRevisions() {
  return useQuery({
    queryKey: [REVISAO_KEY, 'pendentes'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('list_sicoob_order_changes_pending' as never, {} as never);
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as RevisaoPendente[];
    },
  });
}

type SolicitarRevisaoInput = {
  orderId: string;
  escopo: EscopoRevisao;
  itemId: string;
  destinationId?: string | null;
  quantidadeDepois?: number | null;
  motivo: string;
};

export function useSolicitarRevisao() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: SolicitarRevisaoInput) => {
      const { data, error } = await supabase.rpc('request_sicoob_order_change' as never, {
        p_order_id: input.orderId,
        p_escopo: input.escopo,
        p_item_id: input.itemId,
        p_destination_id: input.destinationId ?? null,
        p_quantity_after: input.quantidadeDepois ?? null,
        p_motivo: input.motivo,
      } as never);
      if (error) throw new Error(error.message);
      return data as unknown as string;
    },
    onSuccess: (_data, input) => {
      void queryClient.invalidateQueries({ queryKey: [REVISAO_KEY] });
      void queryClient.invalidateQueries({ queryKey: ['sicoob-order', input.orderId] });
    },
  });
}

export function useDecidirRevisao() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { changeId: string; orderId: string; aprovar: boolean; nota?: string }) => {
      const { data, error } = await supabase.rpc('decide_sicoob_order_change' as never, {
        p_change_id: input.changeId,
        p_aprovar: input.aprovar,
        p_nota: input.nota ?? null,
      } as never);
      if (error) throw new Error(error.message);
      return data as unknown as RevisaoPedido;
    },
    onSuccess: (_data, input) => {
      void queryClient.invalidateQueries({ queryKey: [REVISAO_KEY] });
      void queryClient.invalidateQueries({ queryKey: ['plb41-handoff-fornecedor'] });
      void queryClient.invalidateQueries({ queryKey: ['sicoob-order', input.orderId] });
    },
  });
}