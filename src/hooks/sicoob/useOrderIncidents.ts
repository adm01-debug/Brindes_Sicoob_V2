import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { incidentOpened, incidentTransitionDraft } from '@/lib/sicoob/notification-events';
import { notifySicoobEvent, notifySicoobEvents } from '@/services/sicoob/notificationService';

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
  /** PLA-T085: quem responde pela ocorrência; nulo = sem dono. */
  responsavel_id: string | null;
  /** PLA-T085: prazo combinado com o cooperado. */
  prazo_em: string | null;
  alerta_prazo_em: string | null;
  created_at: string;
  updated_at: string;
}

/** PLA-T085: ocorrência aberta com prazo vencido, para a fila de cobrança. */
export interface SicoobOrderIncidentLate {
  id: string;
  order_id: string;
  protocol: string | null;
  categoria: IncidentCategory;
  status: IncidentStatus;
  prazo_em: string;
  horas_atraso: number;
  responsavel_id: string | null;
  created_at: string;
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
  late: () => ['sicoob_order_incidents_late'] as const,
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
      const row = data as SicoobOrderIncident;
      if (orderId) {
        await notifySicoobEvent(incidentOpened({ orderId, category: row.categoria, protocol: row.protocol }));
      }
      return row;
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
      const row = data as SicoobOrderIncident;
      if (orderId) {
        await notifySicoobEvents([
          incidentTransitionDraft({
            orderId,
            toStatus: row.status,
            categoria: row.categoria,
            protocol: row.protocol,
            solucao: row.solucao,
          }),
        ]);
      }
      return row;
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
export interface SicoobOrderItemIncidentOutcome {
  id: string;
  incident_id: string;
  order_id: string;
  order_item_id: string;
  solucao: IncidentSolution;
  quantidade: number;
  valor_afetado: number;
  ativo: boolean;
  created_at: string;
  revoked_at: string | null;
}

type OutcomesDb = {
  from(table: 'sicoob_order_item_incident_outcomes'): {
    select(columns?: string): {
      eq(column: string, value: string): {
        order(column: string, options?: { ascending?: boolean }): DbResult<SicoobOrderItemIncidentOutcome[]>;
      };
    };
  };
};

export const orderItemOutcomesKeys = {
  byOrder: (orderId: string | undefined) => ['sicoob_order_item_incident_outcomes', orderId] as const,
};

export function useOrderItemIncidentOutcomes(orderId?: string) {
  return useQuery({
    queryKey: orderItemOutcomesKeys.byOrder(orderId),
    queryFn: async () => {
      const { data, error } = await (supabase as unknown as OutcomesDb)
        .from('sicoob_order_item_incident_outcomes')
        .select('*')
        .eq('order_id', orderId as string)
        .order('created_at', { ascending: true });
      if (error) throw new Error(error.message);
      return (data ?? []) as SicoobOrderItemIncidentOutcome[];
    },
    enabled: Boolean(orderId),
  });
}

function invalidateIncidentViews(queryClient: ReturnType<typeof useQueryClient>, orderId?: string) {
  queryClient.invalidateQueries({ queryKey: orderIncidentsKeys.byOrder(orderId) });
  queryClient.invalidateQueries({ queryKey: orderItemOutcomesKeys.byOrder(orderId) });
  queryClient.invalidateQueries({ queryKey: ['sicoob_order_history', orderId] });
}

/**
 * Baixa por item da ocorrencia resolvida. O valor afetado e calculado no
 * servidor a partir de `line_total_amount`; o total do pedido nao muda porque
 * pedido confirmado ja consumiu verba.
 */
export function useRegisterIncidentItemOutcome(orderId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { incidentId: string; orderItemId: string; quantidade: number; note?: string | null }) => {
      const { data, error } = await db.rpc('sicoob_register_incident_item_outcome', {
        p_incident_id: input.incidentId,
        p_order_item_id: input.orderItemId,
        p_quantidade: input.quantidade,
        p_note: input.note ?? null,
      });
      if (error) throw new Error(error.message);
      return data as SicoobOrderItemIncidentOutcome;
    },
    onSuccess: (row) => {
      invalidateIncidentViews(queryClient, orderId);
      toast.success(`Baixa de ${row.quantidade} unidade(s) registrada`);
    },
    onError: (error: unknown) => {
      toast.error('Não foi possível dar baixa no item: ' + (error instanceof Error ? error.message : String(error)));
    },
  });
}

export function useRevokeIncidentItemOutcome(orderId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (outcomeId: string) => {
      const { data, error } = await db.rpc('sicoob_revoke_incident_item_outcome', {
        p_outcome_id: outcomeId,
      });
      if (error) throw new Error(error.message);
      return data as SicoobOrderItemIncidentOutcome;
    },
    onSuccess: () => {
      invalidateIncidentViews(queryClient, orderId);
      toast.success('Baixa estornada');
    },
    onError: (error: unknown) => {
      toast.error('Não foi possível estornar: ' + (error instanceof Error ? error.message : String(error)));
    },
  });
}


/** PLA-T085: define responsável e prazo sem passar pelo fluxo de status. */
export function useAssignOrderIncident(orderId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      incidentId: string;
      responsavelId: string | null;
      prazoEm: string | null;
    }) => {
      const { data, error } = await db.rpc('sicoob_assign_order_incident', {
        p_incident_id: input.incidentId,
        p_responsavel_id: input.responsavelId,
        p_prazo_em: input.prazoEm,
      });
      if (error) throw new Error(error.message);
      return data as SicoobOrderIncident;
    },
    onSuccess: (row) => {
      queryClient.invalidateQueries({ queryKey: orderIncidentsKeys.byOrder(orderId) });
      queryClient.invalidateQueries({ queryKey: orderIncidentsKeys.late() });
      toast.success(
        row.responsavel_id
          ? `Ocorrência ${row.protocol ?? ''} atribuída`
          : `Ocorrência ${row.protocol ?? ''} sem responsável`,
      );
    },
    onError: (error: unknown) => {
      toast.error('Não foi possível atribuir a ocorrência: ' + (error instanceof Error ? error.message : String(error)));
    },
  });
}

/** PLA-T085: ocorrências abertas com prazo vencido. */
export function useLateOrderIncidents(limit = 50) {
  return useQuery({
    queryKey: orderIncidentsKeys.late(),
    queryFn: async (): Promise<SicoobOrderIncidentLate[]> => {
      const { data, error } = await db.rpc('sicoob_order_incidents_em_atraso', { p_limit: limit });
      if (error) throw new Error(error.message);
      return (data ?? []) as SicoobOrderIncidentLate[];
    },
    staleTime: 60_000,
  });
}
