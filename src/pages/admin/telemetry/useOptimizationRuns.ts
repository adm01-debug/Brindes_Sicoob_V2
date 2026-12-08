/**
 * useOptimizationRuns
 * --------------------------------------------------------------
 * Histórico de execuções da fila de otimizações. Cada chamada de
 * `complete_optimization` grava uma linha em `optimization_queue_runs`
 * (status final, guardrail, duração e notas) — sem esta leitura o
 * histórico ficava apenas no banco.
 */
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export const OPTIMIZATION_RUNS_KEY = ['admin', 'optimization-runs'];

const LIMITE = 50;

export interface OptimizationRun {
  id: string;
  queue_id: string;
  status: string;
  notes: string | null;
  guardrail_status: string | null;
  duration_ms: number | null;
  created_at: string;
  queue_title: string | null;
}

interface LinhaCrua {
  id: string;
  queue_id: string;
  status: string;
  notes: string | null;
  guardrail_status: string | null;
  duration_ms: number | null;
  created_at: string;
  optimization_queue: { title: string | null } | { title: string | null }[] | null;
}

/** O embed do PostgREST devolve objeto ou array conforme a cardinalidade. */
function tituloDoItem(embed: LinhaCrua['optimization_queue']): string | null {
  if (!embed) return null;
  const primeiro = Array.isArray(embed) ? embed[0] : embed;
  return primeiro?.title ?? null;
}

async function listarExecucoes(): Promise<OptimizationRun[]> {
  const { data, error } = await supabase
    .from('optimization_queue_runs' as never)
    .select(
      'id, queue_id, status, notes, guardrail_status, duration_ms, created_at, optimization_queue(title)',
    )
    .order('created_at', { ascending: false })
    .limit(LIMITE);
  if (error) throw error;
  return ((data ?? []) as unknown as LinhaCrua[]).map((linha) => ({
    id: linha.id,
    queue_id: linha.queue_id,
    status: linha.status,
    notes: linha.notes,
    guardrail_status: linha.guardrail_status,
    duration_ms: linha.duration_ms,
    created_at: linha.created_at,
    queue_title: tituloDoItem(linha.optimization_queue),
  }));
}

export function useOptimizationRuns() {
  const query = useQuery<OptimizationRun[]>({
    queryKey: OPTIMIZATION_RUNS_KEY,
    queryFn: listarExecucoes,
    refetchInterval: 30_000,
  });

  return {
    runs: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}
