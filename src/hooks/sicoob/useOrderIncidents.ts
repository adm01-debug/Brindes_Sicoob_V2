import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { supabase } from '@/integrations/supabase/client';
import {
  incidentStatusLabel,
  type IncidentCategory,
  type IncidentSolution,
  type IncidentStatus,
} from '@/lib/sicoob/orderIncidents';

export interface SicoobOrderIncident {
  id: string;
  order_id: string;
  order_item_id: string | null;
  protocol: string | null;
  categoria: IncidentCategory;
  status: IncidentStatus;
  descricao: string;
  evidencias: string[] | null;
  solucao: IncidentSolution | null;
  solucao_detalhe: string | null;
  aberto_por: string | null;
  resolvido_por: string | null;
  resolvido_em: string | null;
  discordancia_motivo: string | null;
  reaberto_em: string | null;
  created_at: string;
  updated_at: string;
}

export interface SicoobOrderIncidentEvent {
  id: string;
  incident_id: string;
  from_status: string | null;
  to_status: string;
  solucao: string | null;
  note: string | null;
  actor_id: string | null;
  created_at: string;
}

type DbResult<T> = Promise<{ data: T | null; error: { message: string } | null }>;

interface IncidentsSelectChain {
  eq(column: string, value: string): {
    order(column: string, options?: { ascending?: boolean }): DbResult<SicoobOrderIncident[]>;
  };
}

interface IncidentsDb {
  from(table: 'sicoob_order_incidents'): { select(columns?: string): IncidentsSelectChain };
  from(table: 'sicoob_order_incident_events'): {
    select(columns?: string): { in(column: string, values: string[]): { order(column: string, options?: { ascending?: boolean }): DbResult<SicoobOrderIncidentEvent[]> } };
  };
  rpc(fn: string, args?: Record<string, unknown>): DbResult<unknown>;
}

const db = supabase as unknown as IncidentsDb;

export const orderIncidentsKeys = {
  byOrder: (orderId: string | undefined) => ['sicoob_order_incidents', orderId] as const,
  events: (incidentIds: string[]) => ['sicoob_order_incident_events', incidentIds.join(',')] as const,
};

export function useOrderIncidents(orderId?: string) {
  const incidents = useQuery({
    queryKey: orderIncidentsKeys.byOrder(orderId),
    queryFn: async () => {
      const { data, error } = await db
        .from('sicoob_order_incidents')
        .select('*')
        .eq('order_id', orderId as string)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as SicoobOrderIncident[];
    },
    enabled: Boolean(orderId),
  });

  const ids = (incidents.data ?? []).map((row) => row.id);
  const events = useQuery({
    queryKey: orderIncidentsKeys.events(ids),
    queryFn: async () => {
      const { data, error } = await db
        .from('sicoob_order_incident_events')
        .select('*')
        .in('incident_id', ids)
        .order('created_at', { ascending: true });
      if (error) throw new Error(error.message);
      return (data ?? []) as SicoobOrderIncidentEvent[];
    },
    enabled: ids.length > 0,
  });

  return {
    incidents: incidents.data ?? [],
    events: events.data ?? [],
    isLoading: incidents.isLoading,
    isError: incidents.isError,
    refetch: incidents.refetch,
  };
}

export function useOpenOrderIncident(orderId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      categoria: IncidentCategory;
      descricao: string;
      itemId?: string | null;
      evidencias?: string[];
    }) => {
      const { data, error } = await db.rpc('sicoob_open_order_incident', {
        p_order_id: orderId,
        p_categoria: input.categoria,
        p_descricao: input.descricao,
        p_item_id: input.itemId ?? null,
        p_evidencias: input.evidencias ?? [],
      });
      if (error) throw new Error(error.message);
      return data as SicoobOrderIncident;
    },
    onSuccess: (row) => {
      queryClient.invalidateQueries({ queryKey: orderIncidentsKeys.byOrder(orderId) });
      queryClient.invalidateQueries({ queryKey: ['sicoob_orders_list'] });
      queryClient.invalidateQueries({ queryKey: ['sicoob_order_history', orderId] });
      toast.success(`Ocorrência ${row.protocol ?? ''} aberta`.trim());
    },
    onError: (error: unknown) => {
      toast.error('Não foi possível abrir a ocorrência: ' + (error instanceof Error ? error.message : String(error)));
    },
  });
}

export function useTransitionOrderIncident(orderId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      incidentId: string;
      toStatus: IncidentStatus;
      solucao?: IncidentSolution | null;
      note?: string | null;
    }) => {
      const { data, error } = await db.rpc('sicoob_transition_order_incident', {
        p_incident_id: input.incidentId,
        p_to_status: input.toStatus,
        p_solucao: input.solucao ?? null,
        p_note: input.note ?? null,
      });
      if (error) throw new Error(error.message);
      return data as SicoobOrderIncident;
    },
    onSuccess: (row) => {
      queryClient.invalidateQueries({ queryKey: orderIncidentsKeys.byOrder(orderId) });
      queryClient.invalidateQueries({ queryKey: ['sicoob_orders_list'] });
      queryClient.invalidateQueries({ queryKey: ['sicoob_order_history', orderId] });
      toast.success(`Ocorrência ${row.protocol ?? ''} agora está ${incidentStatusLabel(row.status).toLowerCase()}`.trim());
    },
    onError: (error: unknown) => {
      toast.error('Não foi possível mudar a ocorrência: ' + (error instanceof Error ? error.message : String(error)));
    },
  });
}