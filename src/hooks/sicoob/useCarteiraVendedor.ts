/**
 * SIC-014 — carteira formal do vendedor.
 *
 * A carteira deixa de ser "os pedidos que eu criei" e passa a ser a atribuição
 * vendedor × PA. A escrita vai pelas RPCs `atribuir_pa_ao_vendedor` e
 * `remover_pa_do_vendedor`, que conferem permissão e cooperativa no banco.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface VinculoCarteira {
  id: string;
  cooperativa_id: string;
  vendedor_user_id: string;
  pa_id: string;
  created_at: string;
  pa?: { nome: string | null; codigo: string | null } | null;
  vendedor?: { full_name: string | null; email: string | null } | null;
}

const CARTEIRA_COLUMNS = `
  id, cooperativa_id, vendedor_user_id, pa_id, created_at,
  pa:postos_atendimento(nome, codigo),
  vendedor:profiles(full_name, email)
`;

export function useCarteiraDaCooperativa(cooperativaId: string | null) {
  return useQuery({
    queryKey: ['sic014', 'carteira', cooperativaId],
    enabled: Boolean(cooperativaId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sicoob_carteira_vendedor' as never)
        .select(CARTEIRA_COLUMNS)
        .eq('cooperativa_id', cooperativaId as string)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as VinculoCarteira[];
    },
  });
}

export function useMinhaCarteira() {
  return useQuery({
    queryKey: ['sic014', 'minha-carteira'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sicoob_carteira_vendedor' as never)
        .select(CARTEIRA_COLUMNS);
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as VinculoCarteira[];
    },
  });
}

export function useAtribuirCarteira(cooperativaId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { vendedorId: string; paId: string }) => {
      const { error } = await supabase.rpc('atribuir_pa_ao_vendedor' as never, {
        p_vendedor_id: input.vendedorId,
        p_pa_id: input.paId,
      } as never);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sic014'] });
    },
  });
}

export function useRemoverCarteira(cooperativaId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { vendedorId: string; paId: string }) => {
      const { error } = await supabase.rpc('remover_pa_do_vendedor' as never, {
        p_vendedor_id: input.vendedorId,
        p_pa_id: input.paId,
      } as never);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sic014'] });
    },
  });
}
