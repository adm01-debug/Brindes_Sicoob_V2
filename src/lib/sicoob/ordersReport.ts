import { endOfDay, format } from 'date-fns';
import type { DateRange } from 'react-day-picker';
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';
import { isCommittedSicoobOrder } from '@/utils/sicoob/orderFinancials';

// `campaign_id` existe no banco, mas `types.ts` ainda não foi regerado.
export type SicoobReportOrder = Database['public']['Tables']['sicoob_orders']['Row'] & {
  campaign_id?: string | null;
};

export const ALL_CAMPAIGNS = 'all';
export const NO_CAMPAIGN = 'none';

const PAGE_SIZE = 1000;

async function fetchOrdersPage(
  scope: { column: 'pa_id' | 'cooperative_id'; id: string },
  range: DateRange & { from: Date },
  offset: number,
): Promise<SicoobReportOrder[]> {
  let query = supabase
    .from('sicoob_orders')
    .select('*')
    .gte('created_at', range.from.toISOString())
    .eq(scope.column, scope.id);
  if (range.to) query = query.lte('created_at', endOfDay(range.to).toISOString());

  const { data, error } = await query
    .order('created_at', { ascending: false })
    .order('id', { ascending: true })
    .range(offset, offset + PAGE_SIZE - 1);
  if (error) throw error;
  return data ?? [];
}

export async function fetchAllOrdersInRange(
  paId: string | null | undefined,
  cooperativeId: string | null | undefined,
  date?: DateRange,
): Promise<SicoobReportOrder[]> {
  if (!date?.from) return [];
  const scope = paId
    ? { column: 'pa_id' as const, id: paId }
    : cooperativeId
      ? { column: 'cooperative_id' as const, id: cooperativeId }
      : null;
  if (!scope) return [];

  const rows: SicoobReportOrder[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const page = await fetchOrdersPage(scope, { ...date, from: date.from }, offset);
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

export function filterByCampaign(
  orders: SicoobReportOrder[],
  campaignId: string,
): SicoobReportOrder[] {
  if (campaignId === ALL_CAMPAIGNS) return orders;
  if (campaignId === NO_CAMPAIGN) return orders.filter((order) => !order.campaign_id);
  return orders.filter((order) => order.campaign_id === campaignId);
}

/** O escopo impresso no PDF precisa dizer qual recorte de campanha foi aplicado. */
export function reportScopeLabel(
  scope: string,
  campaignId: string,
  names: ReadonlyMap<string, string>,
): string {
  if (campaignId === NO_CAMPAIGN) return `${scope} · Sem campanha`;
  const name = names.get(campaignId);
  return name ? `${scope} · Campanha ${name}` : scope;
}

export interface StatusBucket {
  label: string;
  count: number;
  total: number;
}

/** Confirmados + em aberto + cancelados/rejeitados somam todos os pedidos do período. */
export function summarizeByStatus(orders: SicoobReportOrder[]): StatusBucket[] {
  const confirmed = { label: 'Confirmados', count: 0, total: 0 };
  const open = { label: 'Em aberto', count: 0, total: 0 };
  const cancelled = { label: 'Cancelados/rejeitados', count: 0, total: 0 };
  for (const order of orders) {
    let bucket = open;
    if (isCommittedSicoobOrder(order)) bucket = confirmed;
    else if (order.status === 'cancelled' || order.status === 'rejected') bucket = cancelled;
    bucket.count += 1;
    bucket.total += Number(order.total_amount || 0);
  }
  return [confirmed, open, cancelled];
}

function campaignName(order: SicoobReportOrder, names: ReadonlyMap<string, string>): string {
  if (!order.campaign_id) return 'Sem campanha';
  return names.get(order.campaign_id) ?? 'Campanha não identificada';
}

export function buildExportRows(orders: SicoobReportOrder[], names: ReadonlyMap<string, string>) {
  return orders.map((order) => ({
    Data: format(new Date(order.created_at), 'dd/MM/yyyy'),
    Pedido: order.order_number || order.id.slice(0, 8),
    Campanha: campaignName(order, names),
    Status: order.status.toUpperCase(),
    'Valor (R$)': order.total_amount,
  }));
}

export function buildSummaryRows(orders: SicoobReportOrder[]) {
  return summarizeByStatus(orders).map((bucket) => ({
    Situação: bucket.label,
    Pedidos: bucket.count,
    'Valor (R$)': bucket.total,
  }));
}
