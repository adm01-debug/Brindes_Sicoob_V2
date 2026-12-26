/**
 * SIC-002 — Papel e escopo da Central.
 *
 * A Central enxergava nada: todo consolidado regional dependia de um admin da
 * Promo. A autorização vive no banco (`central_visao_consolidada` é SECURITY
 * DEFINER e resolve a Central por `auth.uid()` via `get_user_central_id`), então
 * este módulo só transporta a chamada — nunca decide escopo no cliente.
 */
import { supabase } from '@/integrations/supabase/client';

export type CentralConsolidadoRow = {
  central_id: string;
  central_name: string;
  singular_id: string;
  singular_name: string;
  orcamentos: number;
  orcamentos_aprovados: number;
  valor_aprovado: number;
  pedidos: number;
};

export type CentralConsolidadoTotais = {
  singulares: number;
  orcamentos: number;
  orcamentos_aprovados: number;
  valor_aprovado: number;
  pedidos: number;
};

export const CENTRAL_PERIODOS = [30, 90, 180, 365] as const;
export type CentralPeriodo = (typeof CENTRAL_PERIODOS)[number];

export async function getCentralConsolidado(dias: CentralPeriodo = 90): Promise<CentralConsolidadoRow[]> {
  const { data, error } = await supabase.rpc('central_visao_consolidada', { _dias: dias });
  if (error) throw error;
  return (data ?? []) as CentralConsolidadoRow[];
}

export function somarConsolidado(rows: CentralConsolidadoRow[]): CentralConsolidadoTotais {
  return rows.reduce<CentralConsolidadoTotais>(
    (acc, row) => ({
      singulares: acc.singulares + 1,
      orcamentos: acc.orcamentos + Number(row.orcamentos ?? 0),
      orcamentos_aprovados: acc.orcamentos_aprovados + Number(row.orcamentos_aprovados ?? 0),
      valor_aprovado: acc.valor_aprovado + Number(row.valor_aprovado ?? 0),
      pedidos: acc.pedidos + Number(row.pedidos ?? 0),
    }),
    { singulares: 0, orcamentos: 0, orcamentos_aprovados: 0, valor_aprovado: 0, pedidos: 0 },
  );
}

export async function vincularUsuarioCentral(userId: string, centralId: string | null): Promise<void> {
  const { error } = await supabase.rpc('vincular_usuario_central', {
    _user_id: userId,
    _central_id: centralId,
  });
  if (error) throw error;
}
