/**
 * PLB-36 — exceções governadas da política de aprovação.
 *
 * Leitura direta na tabela (RLS limita ao escopo do usuário); escrita sempre
 * pelas RPCs `plb36_*`, que impõem segregação de funções, validade e limite.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { ExcecaoPolitica, EscopoExcecao, TipoExcecao } from '@/lib/sicoob/policyExceptions';

const EXCECOES_KEY = 'plb36-excecoes';

export function usePolicyExceptions() {
  return useQuery({
    queryKey: [EXCECOES_KEY],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sicoob_policy_exceptions' as never)
        .select('*')
        .order('solicitado_em', { ascending: false })
        .limit(300);
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as ExcecaoPolitica[];
    },
  });
}

export type NovaExcecao = {
  tipo: TipoExcecao;
  escopo: EscopoExcecao;
  cooperativaId: string | null;
  paId: string | null;
  orderId: string | null;
  justificativa: string;
  validaDe: string;
  validaAte: string;
  limiteUsos: string;
};

export function useSolicitarExcecao() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: NovaExcecao) => {
      const limite = input.limiteUsos.trim();
      const { data, error } = await supabase.rpc('plb36_solicitar_excecao' as never, {
        p_tipo: input.tipo,
        p_escopo: input.escopo,
        p_cooperativa_id: input.escopo === "cooperativa" || input.escopo === "pa" ? input.cooperativaId : null,
        p_pa_id: input.escopo === "pa" ? input.paId : null,
        p_order_id: input.escopo === "pedido" ? input.orderId : null,
        p_justificativa: input.justificativa.trim(),
        p_valida_de: new Date(input.validaDe).toISOString(),
        p_valida_ate: new Date(input.validaAte).toISOString(),
        p_limite_usos: limite === "" ? null : Number(limite),
      } as never);
      if (error) throw new Error(error.message);
      return data as unknown as string;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [EXCECOES_KEY] }),
  });
}

export function useDecidirExcecao() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; aprovar: boolean; motivo: string | null }) => {
      const { error } = await supabase.rpc('plb36_decidir_excecao' as never, {
        p_excecao_id: input.id,
        p_aprovar: input.aprovar,
        p_motivo: input.motivo,
      } as never);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [EXCECOES_KEY] }),
  });
}

export function useRevogarExcecao() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; motivo: string }) => {
      const { error } = await supabase.rpc('plb36_revogar_excecao' as never, {
        p_excecao_id: input.id,
        p_motivo: input.motivo,
      } as never);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [EXCECOES_KEY] }),
  });
}

export function useExpirarExcecoes() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('plb36_expirar_excecoes' as never);
      if (error) throw new Error(error.message);
      return (data as unknown as number) ?? 0;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [EXCECOES_KEY] }),
  });
}
