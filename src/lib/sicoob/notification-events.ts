/**
 * SIC-114 — catálogo de eventos de notificação dos fluxos Sicoob.
 *
 * Arte, documento, remessa e avaria aconteciam sem avisar ninguém: a arte
 * aguardando decisão e a entrega com avaria só eram descobertas por quem
 * abrisse a tela do pedido. Aqui ficam, num só lugar, **quem** é avisado,
 * **por qual canal** e **com qual texto** em cada evento — para a regra não
 * morar espalhada dentro de componente.
 *
 * O destinatário deste módulo é o **time interno** (compras, arte, logística):
 * o cooperado já é avisado pelo e-mail transacional do pedido
 * (`send-transactional-email`). Avisar o cooperado de uma ocorrência aberta
 * internamente seria ruído — e o texto do incidente pode conter avaliação
 * interna.
 */

import { incidentCategoryLabel, incidentSolutionLabel } from './orderIncidents';
import type { IncidentCategory, IncidentSolution, IncidentStatus } from './orderIncidents';

/** Canais que a tabela `notifications` entrega (coluna `channels`). */
export type EventChannel = 'in_app' | 'email';

export type SicoobNotificationEvent =
  | 'art_pending_decision'
  | 'art_approved'
  | 'art_rejected'
  | 'document_available'
  | 'shipment_in_transit'
  | 'shipment_delivered'
  | 'incident_opened'
  | 'incident_resolved';

export const SICOOB_NOTIFICATION_EVENTS: readonly SicoobNotificationEvent[] = [
  'art_pending_decision',
  'art_approved',
  'art_rejected',
  'document_available',
  'shipment_in_transit',
  'shipment_delivered',
  'incident_opened',
  'incident_resolved',
];

export interface EventDefinition {
  event: SicoobNotificationEvent;
  /** `type` da tabela `notifications`. */
  type: 'info' | 'success' | 'warning' | 'error';
  category: string;
  priority: number;
  channels: readonly EventChannel[];
}

/**
 * Prioridade é o que ordena a central de notificações. Ocorrência e arte
 * parada vêm antes de "saiu para entrega": as duas primeiras exigem decisão,
 * a terceira só informa.
 */
export const EVENT_DEFINITIONS: Record<SicoobNotificationEvent, EventDefinition> = {
  art_pending_decision: { event: 'art_pending_decision', type: 'warning', category: 'arte', priority: 8, channels: ['in_app'] },
  art_approved: { event: 'art_approved', type: 'success', category: 'arte', priority: 3, channels: ['in_app'] },
  art_rejected: { event: 'art_rejected', type: 'warning', category: 'arte', priority: 7, channels: ['in_app'] },
  document_available: { event: 'document_available', type: 'info', category: 'documento', priority: 4, channels: ['in_app'] },
  shipment_in_transit: { event: 'shipment_in_transit', type: 'info', category: 'remessa', priority: 2, channels: ['in_app'] },
  shipment_delivered: { event: 'shipment_delivered', type: 'success', category: 'remessa', priority: 3, channels: ['in_app'] },
  // So in-app: o e-mail transacional resolve o destinatario a partir do
  // pedido, ou seja, avisaria o cooperado de uma ocorrencia aberta
  // internamente — e o texto pode conter avaliacao interna.
  incident_opened: { event: 'incident_opened', type: 'error', category: 'ocorrencia', priority: 10, channels: ['in_app'] },
  incident_resolved: { event: 'incident_resolved', type: 'success', category: 'ocorrencia', priority: 5, channels: ['in_app'] },
};

export interface NotificationDraft {
  title: string;
  message: string;
  type: EventDefinition['type'];
  category: string;
  priority: number;
  channels: EventChannel[];
  action_url: string;
  source_system: string;
  source_entity_type: string;
  source_entity_id: string;
}

export interface OrderRef {
  /** Identificador do pedido — entra no link e no texto. */
  orderId: string;
}

const pedidoCurto = (orderId: string) => orderId.slice(0, 8);

function base(event: SicoobNotificationEvent, ref: OrderRef) {
  const definicao = EVENT_DEFINITIONS[event];
  return {
    type: definicao.type,
    category: definicao.category,
    priority: definicao.priority,
    channels: [...definicao.channels],
    source_system: 'compras',
    source_entity_type: 'order',
    source_entity_id: ref.orderId,
    action_url: `/pedidos/${ref.orderId}`,
  };
}

export function artPendingDecision(ref: OrderRef & { artName: string }): NotificationDraft {
  return {
    ...base('art_pending_decision', ref),
    title: 'Arte aguardando decisão',
    message: `A arte "${ref.artName}" do pedido #${pedidoCurto(ref.orderId)} está aguardando aprovação ou recusa.`,
  };
}

export function artDecided(
  ref: OrderRef & { artName: string; approved: boolean; reason?: string | null },
): NotificationDraft {
  const motivo = ref.reason?.trim();
  return {
    ...base(ref.approved ? 'art_approved' : 'art_rejected', ref),
    title: ref.approved ? 'Arte aprovada' : 'Arte recusada',
    message: ref.approved
      ? `A arte "${ref.artName}" do pedido #${pedidoCurto(ref.orderId)} foi aprovada e libera a produção.`
      : `A arte "${ref.artName}" do pedido #${pedidoCurto(ref.orderId)} foi recusada${motivo ? `: ${motivo}` : '.'}`,
  };
}

export function documentAvailable(
  ref: OrderRef & { documentName: string; docId: string },
): NotificationDraft {
  return {
    ...base('document_available', ref),
    title: 'Documento disponível',
    message: `${ref.documentName} do pedido #${pedidoCurto(ref.orderId)} está disponível para download.`,
    source_entity_type: 'order_document',
    source_entity_id: ref.docId,
    action_url: `/pedidos/${ref.orderId}?aba=documentos`,
  };
}

const SHIPMENT_STATUS: Record<string, { event: SicoobNotificationEvent; title: string; frase: string }> = {
  in_transit: { event: 'shipment_in_transit', title: 'Remessa em trânsito', frase: 'saiu para entrega' },
  delivered: { event: 'shipment_delivered', title: 'Remessa entregue', frase: 'foi entregue' },
};

/** Devolve `null` para status que não geram aviso (`pending`, ou desconhecido). */
export function shipmentStatusChanged(
  ref: OrderRef & { status: string; carrier?: string | null },
): NotificationDraft | null {
  const mapa = SHIPMENT_STATUS[ref.status];
  if (!mapa) return null;
  const transportadora = ref.carrier?.trim();
  return {
    ...base(mapa.event, ref),
    title: mapa.title,
    message: `A remessa do pedido #${pedidoCurto(ref.orderId)} ${mapa.frase}${transportadora ? ` (${transportadora})` : ''}.`,
  };
}

export function incidentOpened(
  ref: OrderRef & { category: IncidentCategory; protocol?: string | null },
): NotificationDraft {
  const protocolo = ref.protocol?.trim();
  return {
    ...base('incident_opened', ref),
    title: 'Ocorrência aberta',
    message: `${incidentCategoryLabel(ref.category)} registrada no pedido #${pedidoCurto(ref.orderId)}${protocolo ? ` (protocolo ${protocolo})` : ''}. Precisa de análise.`,
  };
}

export function incidentResolved(
  ref: OrderRef & {
    status: Extract<IncidentStatus, 'resolvida' | 'recusada'>;
    solution?: IncidentSolution | null;
    protocol?: string | null;
  },
): NotificationDraft {
  const protocolo = ref.protocol?.trim();
  const resolvida = ref.status === 'resolvida';
  return {
    ...base('incident_resolved', ref),
    title: resolvida ? 'Ocorrência resolvida' : 'Ocorrência recusada',
    message: resolvida
      ? `A ocorrência${protocolo ? ` ${protocolo}` : ''} do pedido #${pedidoCurto(ref.orderId)} foi resolvida${ref.solution ? ` com ${incidentSolutionLabel(ref.solution).toLowerCase()}` : ''}.`
      : `A ocorrência${protocolo ? ` ${protocolo}` : ''} do pedido #${pedidoCurto(ref.orderId)} foi recusada.`,
  };
}

/** Status de ocorrência que fecham o ciclo e merecem aviso. */
export const INCIDENT_CLOSING_STATUSES = new Set<IncidentStatus>(['resolvida', 'recusada']);

/**
 * Monta o aviso a partir da transição de ocorrência. `null` quando a transição
 * não interessa a ninguém (ex.: `aberta` → `em_analise`).
 */
export function incidentTransitionDraft(input: {
  orderId: string;
  toStatus: IncidentStatus;
  categoria: IncidentCategory;
  protocol?: string | null;
  solucao?: IncidentSolution | null;
}): NotificationDraft | null {
  if (input.toStatus === 'aberta' || input.toStatus === 'reaberta') {
    return incidentOpened({ orderId: input.orderId, category: input.categoria, protocol: input.protocol });
  }
  if (input.toStatus === 'resolvida' || input.toStatus === 'recusada') {
    return incidentResolved({
      orderId: input.orderId,
      status: input.toStatus,
      protocol: input.protocol,
      solution: input.solucao ?? null,
    });
  }
  return null;
}
