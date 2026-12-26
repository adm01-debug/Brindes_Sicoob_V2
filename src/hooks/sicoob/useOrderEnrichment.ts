import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { supabase } from '@/integrations/supabase/client';
import { resumoDoComplemento, validarComplemento } from '@/lib/sicoob/orderEnrichment';

export interface SicoobOrderEnrichment {
  id: string;
  order_id: string;
  source: string;
  origem_externa: string | null;
  payload: Record<string, unknown>;
  campos_alterados: string[];
  received_at: string;
}

/** Complemento atual do pedido (`sicoob_orders.enrichment`). */
export function useOrderEnrichment(orderId: string | undefined) {
  return useQuery({
    queryKey: ['sicoob-order-enrichment', orderId],
    enabled: Boolean(orderId),
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sicoob_orders' as never)
        .select('enrichment, enriched_at')
        .eq('id', orderId as never)
        .maybeSingle();
      if (error) throw new Error(error.message);
      const linha = (data ?? null) as unknown as
        | { enrichment?: Record<string, unknown> | null; enriched_at?: string | null }
        | null;
      return {
        enrichment: (linha?.enrichment ?? {}) as Record<string, unknown>,
        enrichedAt: (linha?.enriched_at ?? null) as string | null,
      };
    },
  });
}

/** Historico de retornos aceitos, do mais novo para o mais antigo. */
export function useOrderEnrichmentHistory(orderId: string | undefined, limite = 10) {
  return useQuery({
    queryKey: ['sicoob-order-enrichment-history', orderId, limite],
    enabled: Boolean(orderId),
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sicoob_order_enrichments' as never)
        .select('*')
        .eq('order_id', orderId as never)
        .order('received_at', { ascending: false })
        .limit(limite);
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as SicoobOrderEnrichment[];
    },
  });
}

/**
 * Registra o retorno de enriquecimento pelo painel — o mesmo caminho que a
 * automacao externa usa. Serve para o operador colar o JSON que o workflow
 * devolveu, sem depender de acesso a edge.
 */
export function useApplyOrderEnrichment(orderId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (entrada: { complemento: unknown; origem: string }) => {
      const validacao = validarComplemento(entrada.complemento);
      if (!validacao.ok) {
        throw new Error(validacao.problemas.join(' '));
      }

      const { data, error } = await supabase.rpc(
        'enrich_sicoob_order' as never,
        {
          p_order_id: orderId,
          p_source: entrada.origem.trim() || 'painel',
          p_enrichment: validacao.aceitos,
          p_origem_externa: null,
        } as never,
      );
      if (error) throw new Error(error.message);

      const resposta = (data ?? {}) as { ok?: boolean; error?: string; enrichment?: Record<string, unknown> };
      if (resposta.ok === false) {
        throw new Error(resposta.error ?? 'O banco recusou o complemento.');
      }
      return resposta.enrichment ?? validacao.aceitos;
    },
    onSuccess: (enrichment) => {
      toast.success(resumoDoComplemento(enrichment));
      queryClient.invalidateQueries({ queryKey: ['sicoob-order-enrichment', orderId] });
      queryClient.invalidateQueries({ queryKey: ['sicoob-order-enrichment-history', orderId] });
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}
