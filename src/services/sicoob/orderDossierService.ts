import { supabase } from '@/integrations/supabase/client';
import { normalizeAssignedRoles } from '@/lib/access/role-policy';
import { isSupervisorOrAbove } from '@/lib/auth/auth-utils';
import { canManageSicoobOrderFulfillment } from '@/lib/sicoob/order-permissions';
import { authService } from '@/services/authService';
import { ORDER_STATUS_CONFIG, type OrderStatus } from '@/types/sicoob/orders';

export type DossierSource =
  | 'history'
  | 'approvals'
  | 'artworks'
  | 'budget'
  | 'invoices'
  | 'payments'
  | 'shipment'
  | 'receipts'
  | 'quote'
  | 'items';

export const DOSSIER_SOURCE_LABELS: Record<DossierSource, string> = {
  history: 'Status',
  approvals: 'Aprovações',
  artworks: 'Artes',
  budget: 'Verba do PA',
  invoices: 'Notas fiscais',
  payments: 'Pagamentos',
  shipment: 'Remessa',
  receipts: 'Recebimentos',
  quote: 'Proposta de origem',
  items: 'Itens do pedido',
};

export interface DossierEvent {
  id: string;
  source: DossierSource;
  at: string;
  title: string;
  detail: string | null;
  actor: string | null;
}

export interface OrderDossier {
  events: DossierEvent[];
  /** Fontes que não responderam: a linha do tempo está incompleta. */
  failed: DossierSource[];
  /** Fontes que o perfil também não vê nas abas do pedido. */
  restricted: DossierSource[];
  quote: { number: string; version: number | null } | null;
}

export const sourceList = (sources: DossierSource[]) =>
  sources.map((source) => DOSSIER_SOURCE_LABELS[source]).join(', ');

type EventSource = Exclude<DossierSource, 'quote' | 'items'>;
type RawEvent = Omit<DossierEvent, 'source' | 'actor'> & { actorId?: string | null };

const ARTWORK_DECISIONS: Record<string, string> = {
  approved: 'aprovada',
  rejected: 'reprovada',
  revision: 'com revisão solicitada',
};

const BUDGET_ENTRY_LABELS: Record<string, string> = {
  reserva: 'Verba reservada',
  liberacao: 'Reserva de verba liberada',
  compromisso: 'Verba comprometida',
  consumo: 'Verba consumida',
  estorno: 'Estorno de verba',
  ajuste: 'Ajuste de verba',
};

const currency = (value: number) =>
  Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Colunas `date` não têm fuso: converter por `Date` voltaria um dia em Brasília. */
const dateOnly = (value: string) => value.slice(0, 10).split('-').reverse().join('/');

const statusLabel = (status: string) => ORDER_STATUS_CONFIG[status as OrderStatus]?.label ?? status;

const detail = (...parts: (string | null | undefined | false)[]) =>
  parts.filter(Boolean).join(' · ') || null;

function rows<T>({ data, error }: { data: T[] | null; error: unknown }): T[] {
  if (error) throw error;
  return data ?? [];
}

const LOADERS: Record<EventSource, (orderId: string) => Promise<RawEvent[]>> = {
  async history(orderId) {
    const result = await supabase
      .from('sicoob_order_history')
      .select('id, user_id, previous_status, new_status, comment, created_at')
      .eq('order_id', orderId);
    return rows(result).map((row) => ({
      id: row.id,
      at: row.created_at,
      title: `Status: ${statusLabel(row.new_status)}`,
      detail: detail(
        row.previous_status && `antes: ${statusLabel(row.previous_status)}`,
        row.comment,
      ),
      actorId: row.user_id,
    }));
  },

  async approvals(orderId) {
    const result = await supabase
      .from('sicoob_approval_requests')
      .select(
        'id, status, requester_id, approver_id, amount_at_request, request_reason, rejection_reason, created_at, updated_at',
      )
      .eq('order_id', orderId);
    return rows(result).flatMap((row) => {
      const requested: RawEvent = {
        id: `${row.id}-pedido`,
        at: row.created_at,
        title: 'Aprovação solicitada',
        detail: detail(currency(row.amount_at_request), row.request_reason),
        actorId: row.requester_id,
      };
      if (row.status === 'pending') return [requested];
      const rejected = row.status === 'rejected';
      return [
        requested,
        {
          id: `${row.id}-decisao`,
          at: row.updated_at,
          title: rejected ? 'Aprovação recusada' : 'Aprovação concedida',
          detail: rejected ? row.rejection_reason : null,
          actorId: row.approver_id,
        },
      ];
    });
  },

  async artworks(orderId) {
    const result = await supabase
      .from('sicoob_order_artwork_versions')
      .select('id, version, status, feedback, created_by, created_at, decided_by, decided_at')
      .eq('order_id', orderId);
    return rows(result).flatMap((row) => {
      const sent: RawEvent = {
        id: `${row.id}-envio`,
        at: row.created_at,
        title: `Arte v${row.version} enviada`,
        detail: null,
        actorId: row.created_by,
      };
      if (!row.decided_at) return [sent];
      return [
        sent,
        {
          id: `${row.id}-decisao`,
          at: row.decided_at,
          title: `Arte v${row.version} ${ARTWORK_DECISIONS[row.status] ?? row.status}`,
          detail: row.feedback,
          actorId: row.decided_by,
        },
      ];
    });
  },

  async budget(orderId) {
    const result = await supabase
      .from('pa_budget_entries')
      .select('id, tipo, valor, motivo, actor_id, created_at')
      .eq('order_id', orderId);
    return rows(result).map((row) => ({
      id: row.id,
      at: row.created_at,
      title: BUDGET_ENTRY_LABELS[row.tipo] ?? row.tipo,
      detail: detail(currency(row.valor), row.motivo),
      actorId: row.actor_id,
    }));
  },

  async invoices(orderId) {
    const result = await supabase
      .from('sicoob_order_invoices')
      .select('id, invoice_number, file_type, amount, issued_at, created_by, created_at')
      .eq('order_id', orderId);
    return rows(result).map((row) => ({
      id: row.id,
      at: row.created_at,
      title: `Nota fiscal ${row.invoice_number} anexada (${row.file_type.toUpperCase()})`,
      detail: detail(
        row.amount !== null && currency(row.amount),
        row.issued_at && `emitida em ${dateOnly(row.issued_at)}`,
      ),
      actorId: row.created_by,
    }));
  },

  async payments(orderId) {
    const result = await supabase
      .from('sicoob_order_payments')
      .select(
        'id, installment_number, amount, due_date, paid_at, refunded_at, refunded_by, refund_reason, created_by, created_at',
      )
      .eq('order_id', orderId);
    return rows(result).flatMap((row) => {
      const parcel = `Parcela ${row.installment_number}`;
      const events: RawEvent[] = [
        {
          id: `${row.id}-registro`,
          at: row.created_at,
          title: `${parcel} registrada`,
          detail: detail(currency(row.amount), `vence em ${dateOnly(row.due_date)}`),
          actorId: row.created_by,
        },
      ];
      if (row.paid_at) {
        events.push({
          id: `${row.id}-pago`,
          at: row.paid_at,
          title: `${parcel} paga`,
          detail: currency(row.amount),
        });
      }
      if (row.refunded_at) {
        events.push({
          id: `${row.id}-estorno`,
          at: row.refunded_at,
          title: `${parcel} estornada`,
          detail: detail(currency(row.amount), row.refund_reason),
          actorId: row.refunded_by,
        });
      }
      return events;
    });
  },

  async shipment(orderId) {
    const result = await supabase
      .from('sicoob_order_shipments')
      .select(
        'id, carrier_name, tracking_code, estimated_delivery, actual_delivery_at, created_by, created_at',
      )
      .eq('order_id', orderId);
    return rows(result).flatMap((row) => {
      const events: RawEvent[] = [
        {
          id: `${row.id}-remessa`,
          at: row.created_at,
          title: 'Remessa registrada',
          detail: detail(
            row.carrier_name,
            row.tracking_code && `rastreio ${row.tracking_code}`,
            row.estimated_delivery && `previsão ${dateOnly(row.estimated_delivery)}`,
          ),
          actorId: row.created_by,
        },
      ];
      if (row.actual_delivery_at) {
        events.push({
          id: `${row.id}-entrega`,
          at: row.actual_delivery_at,
          title: 'Entrega confirmada',
          detail: null,
        });
      }
      return events;
    });
  },

  async receipts(orderId) {
    const result = await supabase
      .from('sicoob_delivery_receipt_events')
      .select(
        'id, received_quantity, damaged_quantity, missing_quantity, notes, received_by, received_at, sicoob_delivery_allocations!inner(sicoob_order_items!inner(order_id, product_name))',
      )
      .eq('sicoob_delivery_allocations.sicoob_order_items.order_id', orderId);
    return rows(result).map((row) => ({
      id: row.id,
      at: row.received_at,
      title: 'Recebimento registrado',
      detail: detail(
        row.sicoob_delivery_allocations?.sicoob_order_items?.product_name,
        `recebido ${row.received_quantity}, avariado ${row.damaged_quantity}, faltante ${row.missing_quantity}`,
        row.notes,
      ),
      actorId: row.received_by,
    }));
  },
};

async function loadOrder(orderId: string) {
  const { data, error } = await supabase
    .from('sicoob_orders')
    .select('pa_id, cooperative_id, created_by, source_quote_id, source_quote_snapshot')
    .eq('id', orderId)
    .single();
  if (error) throw error;
  return data;
}

type OrderRow = Awaited<ReturnType<typeof loadOrder>>;

/** Mesma regra das abas do pedido. `null` = não foi possível confirmar o perfil. */
async function loadViewerAccess(order: OrderRow | null) {
  const unknown = { payments: null, invoices: null };
  try {
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user.id;
    if (!userId) return unknown;
    const [roleResult, profileResult] = await Promise.all([
      authService.queryRoles(userId),
      authService.fetchProfile(userId),
    ]);
    if (roleResult.error) return unknown;
    const roles = normalizeAssignedRoles(roleResult.data?.map((row) => row.role as string));
    const manages = canManageSicoobOrderFulfillment(
      order,
      profileResult.data ?? { user_id: userId },
      roles,
    );
    return {
      payments: isSupervisorOrAbove(roles),
      invoices: manages ? true : order && !profileResult.error ? false : null,
    };
  } catch {
    return unknown;
  }
}

/** A RLS pode esconder a proposta; o número gravado no pedido continua valendo. */
async function loadQuote(order: OrderRow) {
  const snapshot = order.source_quote_snapshot as { quote_number?: string } | null;
  const fallback = snapshot?.quote_number ? { number: snapshot.quote_number, version: null } : null;
  if (!order.source_quote_id) return { quote: fallback, failed: false };
  const { data, error } = await supabase
    // rls-allow: só número/versão da proposta de origem do pedido; a RLS de quotes limita.
    .from('quotes')
    .select('quote_number, version')
    .eq('id', order.source_quote_id)
    .maybeSingle();
  return {
    quote: data ? { number: data.quote_number, version: data.version } : fallback,
    failed: Boolean(error),
  };
}

/** A RLS de `profiles` é restrita: quem não puder ser lido sai identificado pelo início do ID. */
async function loadActorNames(ids: string[]) {
  if (ids.length === 0) return new Map<string, string | null>();
  const { data } = await supabase.from('profiles').select('user_id, full_name').in('user_id', ids);
  return new Map((data ?? []).map((profile) => [profile.user_id, profile.full_name]));
}

/** Nunca rejeita por falha de fonte: o que não carregar volta em `failed`. */
export async function loadOrderDossier(orderId: string): Promise<OrderDossier> {
  const failed: DossierSource[] = [];
  const restricted: DossierSource[] = [];
  let quote: OrderDossier['quote'] = null;

  const order = await loadOrder(orderId).catch(() => null);
  if (order) {
    const result = await loadQuote(order).catch(() => ({ quote: null, failed: true }));
    quote = result.quote;
    if (result.failed) failed.push('quote');
  } else {
    failed.push('quote');
  }

  const access = await loadViewerAccess(order);
  const sources = (Object.keys(LOADERS) as EventSource[]).filter((source) => {
    if (source !== 'payments' && source !== 'invoices') return true;
    if (access[source] === null) failed.push(source);
    if (access[source] === false) restricted.push(source);
    return access[source] === true;
  });

  const loaded = await Promise.all(
    sources.map(async (source) => {
      try {
        return (await LOADERS[source](orderId)).map((event) => ({ ...event, source }));
      } catch {
        failed.push(source);
        return [];
      }
    }),
  );
  const rawEvents = loaded.flat();

  const actorIds = [
    ...new Set(rawEvents.flatMap((event) => (event.actorId ? [event.actorId] : []))),
  ];
  const names = await loadActorNames(actorIds).catch(() => new Map<string, string | null>());

  const events = rawEvents
    .map(({ actorId, ...event }) => ({
      ...event,
      actor: actorId ? names.get(actorId) || `Usuário ${actorId.slice(0, 8)}` : null,
    }))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

  return { events, failed, restricted, quote };
}
