/**
 * PLB-41 — handoff do pedido ao fornecedor.
 * Toda escrita passa pelas RPCs `send_/decide_sicoob_order_supplier_handoff`;
 * a tabela é somente leitura para o cliente (RLS por escopo do pedido).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { HandoffFornecedor, HandoffPendente } from '@/lib/sicoob/supplierHandoff';

const HANDOFF_KEY = 'plb41-handoff-fornecedor';

export function useSupplierHandoff(orderId: string | null | undefined) {
  return useQuery({
    queryKey: [HANDOFF_KEY, orderId],
    enabled: Boolean(orderId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc(
        'get_sicoob_order_supplier_handoff' as never,
        { p_order_id: orderId } as never,
      );
      if (error) throw new Error(error.message);
      const linhas = (data ?? []) as unknown as HandoffFornecedor[];
      return linhas[0] ?? null;
    },
  });
}

export function usePendingSupplierHandoffs() {
  return useQuery({
    queryKey: [HANDOFF_KEY, 'pendentes'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc(
        'list_sicoob_supplier_handoffs_pending' as never,
        {} as never,
      );
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as HandoffPendente[];
    },
  });
}

export function useEnviarHandoffFornecedor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { orderId: string; nota?: string }) => {
      const nota = input.nota?.trim() ?? '';
      const { data, error } = await supabase.rpc(
        'send_sicoob_order_supplier_handoff' as never,
        { p_order_id: input.orderId, p_note: nota === '' ? null : nota } as never,
      );
      if (error) throw new Error(error.message);
      return data as unknown as string;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [HANDOFF_KEY] }),
  });
}

export function useDecidirHandoffFornecedor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { handoffId: string; decisao: 'accepted' | 'divergent'; nota: string }) => {
      const { error } = await supabase.rpc(
        'decide_sicoob_order_supplier_handoff' as never,
        {
          p_handoff_id: input.handoffId,
          p_decision: input.decisao,
          p_note: input.nota.trim(),
        } as never,
      );
      if (error) throw new Error(error.message);
      return true;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [HANDOFF_KEY] }),
  });
}