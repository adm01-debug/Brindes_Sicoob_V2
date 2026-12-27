/**
 * Pendências que pedem ação do gestor da Singular (PLB-46): cada item aponta
 * para a tela que resolve. A RLS já limita o que o ator enxerga; o filtro por
 * cooperativa mantém o mesmo recorte dos indicadores do painel.
 */
import { supabase } from '@/integrations/supabase/client';
import { INCIDENT_OPEN_STATUSES } from '@/lib/sicoob/orderIncidents';
import { sicoobApprovalService } from '@/services/sicoob/approvalService';
import { brandCompetenceService } from '@/services/sicoob/brandCompetenceService';

const INCIDENT_LIST_LIMIT = 5;

export interface PendingIncident {
  id: string;
  order_id: string;
  protocol: string | null;
}

export interface GestorPendencias {
  approvals: number;
  limitRequests: number;
  artworks: number;
  incidentsTotal: number;
  incidents: PendingIncident[];
}

// `sicoob_order_incidents` ainda não está em `types.ts`.
interface IncidentsQuery {
  select(
    columns: string,
    options: { count: 'exact' },
  ): {
    eq(
      column: string,
      value: string,
    ): {
      in(
        column: string,
        values: string[],
      ): {
        order(
          column: string,
          options: { ascending: boolean },
        ): {
          limit(count: number): Promise<{
            data: PendingIncident[] | null;
            count: number | null;
            error: { message: string } | null;
          }>;
        };
      };
    };
  };
}

const db = supabase as unknown as { from(table: 'sicoob_order_incidents'): IncidentsQuery };

// "Aguardando cooperado" está parada esperando o cooperado, não o gestor.
const INCIDENTS_AWAITING_STAFF = INCIDENT_OPEN_STATUSES.filter(
  (status) => status !== 'aguardando_cooperado',
);

/** Só conta o pedido que este ator pode decidir (ex.: autoaprovação é recusada pelo banco). */
async function countDecidableApprovals(cooperativeId: string): Promise<number> {
  const { data, error } = await supabase
    .from('sicoob_approval_requests')
    .select('order_id, sicoob_orders!inner(cooperative_id)')
    .eq('status', 'pending')
    .eq('sicoob_orders.cooperative_id', cooperativeId);
  if (error) throw error;

  const decidable = await Promise.all(
    (data ?? []).map(async (request) => {
      const { data: authority, error: authorityError } = await supabase.rpc(
        'sicoob_current_actor_approval_authority',
        { p_order_id: request.order_id, p_competence: 'approve_order' },
      );
      if (authorityError) throw authorityError;
      return (authority as { can_decide?: boolean } | null)?.can_decide === true;
    }),
  );
  return decidable.filter(Boolean).length;
}

export async function loadGestorPendencias(cooperativeId: string): Promise<GestorPendencias> {
  const [approvals, limits, artworks, incidents] = await Promise.all([
    countDecidableApprovals(cooperativeId),
    sicoobApprovalService.listPendingLimitIncreaseRequests(),
    brandCompetenceService.listPendingArtworkQueue(),
    db
      .from('sicoob_order_incidents')
      .select('id, order_id, protocol, sicoob_orders!inner(cooperative_id)', { count: 'exact' })
      .eq('sicoob_orders.cooperative_id', cooperativeId)
      .in('status', INCIDENTS_AWAITING_STAFF)
      .order('created_at', { ascending: true })
      .limit(INCIDENT_LIST_LIMIT),
  ]);
  if (incidents.error) throw new Error(incidents.error.message);

  return {
    approvals,
    limitRequests: limits.filter(
      (request) =>
        request.can_decide && request.postos_atendimento?.cooperativa_id === cooperativeId,
    ).length,
    artworks: artworks.filter((artwork) => artwork.cooperative_id === cooperativeId).length,
    incidentsTotal: incidents.count ?? 0,
    incidents: incidents.data ?? [],
  };
}
