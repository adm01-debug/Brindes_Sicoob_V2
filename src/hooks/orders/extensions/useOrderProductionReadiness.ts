import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export type LatestArtworkDecision = {
  status: 'pending' | 'approved' | 'rejected' | 'revision' | 'invalidated';
  version: number;
} | null;

export const productionReadinessQueryKey = (orderId?: string) =>
  ['sicoob-order-artwork', orderId, 'latest'] as const;

export function useOrderProductionReadiness(orderId?: string) {
  return useQuery({
    queryKey: productionReadinessQueryKey(orderId),
    queryFn: async (): Promise<LatestArtworkDecision> => {
      if (!orderId) return null;
      // PLB-18: cada escopo (pedido inteiro ou item) tem a sua versao vigente,
      // entao a consulta devolve uma linha por escopo em vez de uma por pedido.
      const { data, error } = await supabase
        .from('sicoob_order_artwork_versions')
        .select('status, version')
        .eq('order_id', orderId)
        .eq('is_latest', true);

      if (error) throw error;
      const versions = (data || []) as NonNullable<LatestArtworkDecision>[];
      if (versions.length === 0) return null;

      const blocker = versions.find(item => item.status !== 'approved');
      if (blocker) return blocker;

      return versions.reduce((latest, item) => (item.version > latest.version ? item : latest));
    },
    enabled: Boolean(orderId),
    staleTime: 4 * 60_000,
    refetchInterval: 4 * 60_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
}
