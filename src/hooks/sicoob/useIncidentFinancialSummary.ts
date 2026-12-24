import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  reconciliar,
  porSolucao,
  type IncidentOutcomeRow,
  type IncidentSolution,
} from '@/lib/sicoob/incident-reconciliation';

/** RPC ainda nao esta nos tipos gerados (migration pendente de aplicacao). */
type ReconciliacaoRpc = (
  fn: 'sicoob_incident_reconciliation',
  args: { p_from: string | null; p_to: string | null },
) => Promise<{ data: unknown; error: { message: string } | null }>;

interface RpcRow {
  order_id: string;
  solucao: IncidentSolution;
  valor_afetado: number | string;
  quantidade: number | string;
  ativo: boolean;
  created_at: string;
}

export interface IncidentFinancialSummary {
  resumo: ReturnType<typeof reconciliar>;
  porSolucao: ReturnType<typeof porSolucao>;
  linhas: IncidentOutcomeRow[];
}

const normalizar = (r: RpcRow): IncidentOutcomeRow => ({
  order_id: r.order_id,
  solucao: r.solucao,
  valor_afetado: Number(r.valor_afetado) || 0,
  quantidade: Number(r.quantidade) || 0,
  ativo: r.ativo,
  created_at: r.created_at,
});

export function useIncidentFinancialSummary(from: Date | null, to: Date | null) {
  const isoDe = from ? from.toISOString() : null;
  const isoAte = to ? to.toISOString() : null;

  return useQuery({
    queryKey: ['sicoob', 'incident-reconciliation', isoDe, isoAte],
    queryFn: async (): Promise<IncidentFinancialSummary> => {
      const { data, error } = await (supabase.rpc as unknown as ReconciliacaoRpc)(
        'sicoob_incident_reconciliation',
        { p_from: isoDe, p_to: isoAte },
      );
      if (error) throw new Error(error.message);

      const linhas = ((data ?? []) as RpcRow[]).map(normalizar);
      return { resumo: reconciliar(linhas), porSolucao: porSolucao(linhas), linhas };
    },
    staleTime: 60_000,
  });
}
