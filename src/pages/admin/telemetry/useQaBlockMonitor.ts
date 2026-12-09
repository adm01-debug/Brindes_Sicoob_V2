import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

// ============================================================================
// useQaBlockMonitor — histórico e disparo manual do vigia de bloqueios de QA
// ----------------------------------------------------------------------------
// Histórico: lê public.qa_block_monitor_runs (RLS: can_view_telemetry).
// Disparo: invoca a edge `qa-block-monitor` com o JWT do usuário (papel dev);
// a edge grava a execução na mesma tabela e o histórico é recarregado.
// ============================================================================

export type QaBlockType = 'ERROR_SPIKE' | 'RLS_VIOLATION' | 'TELEMETRY_OFFLINE';

export interface QaBlock {
  type: QaBlockType;
  count?: number;
  message: string;
}

export interface QaBlockMonitorRun {
  id: string;
  ran_at: string;
  trigger: 'cron' | 'manual';
  blocks: QaBlock[];
  blocks_count: number;
}

const HISTORICO_MAX = 20;
export const QA_BLOCK_RUNS_KEY = ['qa-block-monitor-runs'] as const;

export function useQaBlockMonitor() {
  const queryClient = useQueryClient();

  const historico = useQuery<QaBlockMonitorRun[]>({
    queryKey: QA_BLOCK_RUNS_KEY,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('qa_block_monitor_runs')
        .select('id, ran_at, trigger, blocks, blocks_count')
        .order('ran_at', { ascending: false })
        .limit(HISTORICO_MAX);
      if (error) throw error;
      return (data ?? []) as unknown as QaBlockMonitorRun[];
    },
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

  const verificar = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke('qa-block-monitor', { body: {} });
      if (error) throw error;
      return data as { run_id: string; ran_at: string; blocks: QaBlock[] };
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QA_BLOCK_RUNS_KEY }),
  });

  return { historico, verificar };
}
