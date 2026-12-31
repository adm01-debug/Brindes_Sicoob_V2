/**
 * SIC-027 — remanejamento de verba entre PAs da mesma cooperativa.
 *
 * A escrita passa só pela RPC `remanejar_verba_pa`: ela trava as duas verbas,
 * confere o saldo livre da origem, mantém origem e destino dentro da mesma
 * Singular e deixa a trilha em `sis027_remanejamentos` + `pa_budget_adjustments`.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface PaDaCooperativa {
  id: string;
  nome: string;
  codigo: string;
  is_active: boolean;
}

export interface RemanejamentoVerba {
  id: string;
  ano: number;
  mes: number;
  origem_pa_id: string;
  destino_pa_id: string;
  valor: number;
  saldo_origem_antes: number;
  saldo_destino_antes: number;
  motivo: string;
  actor_id: string | null;
  created_at: string;
}

export interface NovoRemanejamento {
  origemPaId: string;
  destinoPaId: string;
  ano: number;
  mes: number;
  valor: number;
  motivo: string;
}

export function usePasDaCooperativa(cooperativaId: string | null) {
  return useQuery({
    queryKey: ['sic027', 'pas', cooperativaId],
    enabled: Boolean(cooperativaId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('postos_atendimento')
        .select('id, nome, codigo, is_active')
        .eq('cooperativa_id', cooperativaId as string)
        .eq('is_active', true)
        .order('nome');
      if (error) throw new Error(error.message);
      return (data ?? []) as PaDaCooperativa[];
    },
  });
}

export function useRemanejamentosDaCooperativa(cooperativaId: string | null) {
  return useQuery({
    queryKey: ['sic027', 'remanejamentos', cooperativaId],
    enabled: Boolean(cooperativaId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sis027_remanejamentos' as never)
        .select('*')
        .eq('cooperativa_id', cooperativaId as string)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as RemanejamentoVerba[];
    },
  });
}

export function useRemanejarVerba() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (novo: NovoRemanejamento) => {
      const { data, error } = await supabase.rpc('remanejar_verba_pa' as never, {
        p_origem_pa_id: novo.origemPaId,
        p_destino_pa_id: novo.destinoPaId,
        p_ano: novo.ano,
        p_mes: novo.mes,
        p_valor: novo.valor,
        p_motivo: novo.motivo,
      } as never);
      if (error) throw new Error(error.message);
      return data as unknown as string;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['sic027'] });
      void queryClient.invalidateQueries({ queryKey: ['pa_budget'] });
    },
  });
}

/** Validação local do formulário: o banco repete todas estas regras. */
export function validarRemanejamento(novo: {
  origemPaId: string;
  destinoPaId: string;
  valor: string;
  motivo: string;
}): string | null {
  if (!novo.origemPaId || !novo.destinoPaId) return 'Escolha o posto de origem e o de destino.';
  if (novo.origemPaId === novo.destinoPaId) return 'Origem e destino precisam ser postos diferentes.';
  const valor = Number(novo.valor.trim().replace(',', '.'));
  if (!Number.isFinite(valor) || valor <= 0) return 'Informe um valor maior que zero.';
  if (novo.motivo.trim().length < 10) return 'Descreva o motivo do remanejamento (mínimo 10 caracteres).';
  return null;
}

/** Competência corrente no fuso da operação (America/Sao_Paulo). */
export function competenciaAtual(referencia: Date = new Date()) {
  const partes = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(referencia);
  const ano = Number(partes.find((parte) => parte.type === 'year')?.value);
  const mes = Number(partes.find((parte) => parte.type === 'month')?.value);
  return { ano, mes };
}
