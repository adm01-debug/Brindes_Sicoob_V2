import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  comPadroes,
  type ParametrosCooperativa,
} from '@/lib/sicoob/cooperative-parameters';

type ParametrosRpc = (
  fn: 'sicoob_parametros_vigentes',
  args: { p_cooperativa_id: string },
) => Promise<{ data: unknown; error: { message: string } | null }>;

type DefinirRpc = (
  fn: 'sicoob_definir_parametros_cooperativa',
  args: {
    p_cooperativa_id: string;
    p_janela_pedido_dias: number;
    p_prazo_ocorrencia_dias: number;
    p_minimo_pedido_valor: number;
    p_sla_atendimento_horas: number;
    p_motivo: string;
  },
) => Promise<{ data: unknown; error: { message: string } | null }>;

interface VigentesRow {
  janela_pedido_dias: number;
  prazo_ocorrencia_dias: number;
  minimo_pedido_valor: number | string;
  sla_atendimento_horas: number;
  configurado: boolean;
}

export interface ParametrosVigentes {
  valores: ParametrosCooperativa;
  configurado: boolean;
}

export function useCooperativeParameters(cooperativaId: string | null) {
  return useQuery({
    queryKey: ['sicoob', 'parametros-cooperativa', cooperativaId],
    enabled: Boolean(cooperativaId),
    queryFn: async (): Promise<ParametrosVigentes> => {
      const { data, error } = await (supabase.rpc as unknown as ParametrosRpc)(
        'sicoob_parametros_vigentes',
        { p_cooperativa_id: cooperativaId as string },
      );
      if (error) throw new Error(error.message);
      const row = (Array.isArray(data) ? data[0] : data) as VigentesRow | undefined;
      if (!row) return { valores: comPadroes(null), configurado: false };
      return {
        valores: comPadroes(row as unknown as Record<string, unknown>),
        configurado: Boolean(row.configurado),
      };
    },
    staleTime: 30_000,
  });
}

export function useSaveCooperativeParameters() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (entrada: {
      cooperativaId: string;
      valores: ParametrosCooperativa;
      motivo: string;
    }) => {
      const { error } = await (supabase.rpc as unknown as DefinirRpc)(
        'sicoob_definir_parametros_cooperativa',
        {
          p_cooperativa_id: entrada.cooperativaId,
          p_janela_pedido_dias: entrada.valores.janela_pedido_dias,
          p_prazo_ocorrencia_dias: entrada.valores.prazo_ocorrencia_dias,
          p_minimo_pedido_valor: entrada.valores.minimo_pedido_valor,
          p_sla_atendimento_horas: entrada.valores.sla_atendimento_horas,
          p_motivo: entrada.motivo,
        },
      );
      if (error) throw new Error(error.message);
    },
    onSuccess: (_d, v) => {
      void qc.invalidateQueries({ queryKey: ['sicoob', 'parametros-cooperativa', v.cooperativaId] });
    },
  });
}
