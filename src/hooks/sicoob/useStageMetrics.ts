/**
 * SIC-123 — carrega os eventos de status do período e deriva o tempo por etapa.
 * A leitura respeita a RLS de `sicoob_order_history`, que já é por carteira.
 */
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  calcularTemposDeEtapa,
  filtrarPorPeriodo,
  type EventoStatus,
} from '@/lib/sicoob/stageMetrics';

export function useStageMetrics(from: Date | null, to: Date | null) {
  return useQuery({
    queryKey: ['sic123', 'etapas', from?.toISOString() ?? null, to?.toISOString() ?? null],
    enabled: Boolean(from && to),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sicoob_order_history')
        .select('order_id, previous_status, new_status, created_at')
        .gte('created_at', (from as Date).toISOString())
        .lte('created_at', (to as Date).toISOString())
        .order('created_at', { ascending: true })
        .limit(5000);
      if (error) throw new Error(error.message);
      const eventos = ((data ?? []) as unknown as EventoStatus[]).filter((e) => e.order_id);
      return calcularTemposDeEtapa(filtrarPorPeriodo(eventos, from as Date, to as Date));
    },
  });
}
