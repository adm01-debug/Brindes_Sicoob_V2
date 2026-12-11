import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { orderDistributionService } from '@/services/sicoob/orderDistributionService';

export function useOrderItemDistributionBalance(orderId: string | undefined) {
  return useQuery({
    queryKey: ['sicoob-order-item-distribution-balance', orderId],
    queryFn: () => orderDistributionService.getBalance(orderId as string),
    enabled: Boolean(orderId),
  });
}

interface CooperativePa {
  id: string;
  nome: string;
  codigo: string;
  endereco: string | null;
  cidade: string | null;
  uf: string | null;
}

export function useCooperativaActivePas(cooperativeId: string | null | undefined) {
  return useQuery({
    queryKey: ['sicoob-cooperativa-active-pas', cooperativeId],
    queryFn: async (): Promise<CooperativePa[]> => {
      const { data, error } = await supabase
        .from('postos_atendimento')
        .select('id, nome, codigo, endereco, cidade, uf')
        .eq('cooperativa_id', cooperativeId as string)
        .eq('is_active', true)
        .order('nome', { ascending: true });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
    enabled: Boolean(cooperativeId),
  });
}