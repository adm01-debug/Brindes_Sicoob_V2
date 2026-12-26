import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ from: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from } }));

import {
  ALL_CAMPAIGNS,
  NO_CAMPAIGN,
  buildExportRows,
  fetchAllOrdersInRange,
  filterByCampaign,
  reportScopeLabel,
  summarizeByStatus,
  type SicoobReportOrder,
} from '@/lib/sicoob/ordersReport';

function order(id: string, status: string, total: number, campaign: string | null = null) {
  return {
    id,
    status,
    total_amount: total,
    campaign_id: campaign,
    created_at: '2026-12-10T12:00:00Z',
    order_number: null,
  } as unknown as SicoobReportOrder;
}

function pageQuery(data: SicoobReportOrder[]) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  for (const method of ['select', 'gte', 'lte', 'eq', 'order', 'range']) {
    chain[method] = vi.fn(() => chain);
  }
  chain.then = vi.fn((resolve, reject) =>
    Promise.resolve({ data, error: null }).then(resolve, reject),
  );
  return chain;
}

describe('relatório Sicoob: pedidos do período', () => {
  beforeEach(() => mocks.from.mockReset());

  it('busca todas as páginas quando o período passa de 1000 pedidos', async () => {
    const full = Array.from({ length: 1000 }, (_, i) => order(`a${i}`, 'confirmed', 1));
    const second = pageQuery([order('b', 'confirmed', 1)]);
    mocks.from.mockReturnValueOnce(pageQuery(full)).mockReturnValueOnce(second);

    const rows = await fetchAllOrdersInRange(null, 'coop-1', { from: new Date('2026-01-01') });

    expect(rows).toHaveLength(1001);
    expect(second.range).toHaveBeenCalledWith(1000, 1999);
    expect(second.eq).toHaveBeenCalledWith('cooperative_id', 'coop-1');
  });

  it('não consulta sem escopo ou sem início de período', async () => {
    expect(await fetchAllOrdersInRange(null, null, { from: new Date() })).toEqual([]);
    expect(await fetchAllOrdersInRange('pa', null, undefined)).toEqual([]);
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('filtra por campanha', () => {
    const orders = [order('1', 'confirmed', 10, 'c1'), order('2', 'confirmed', 20)];
    expect(filterByCampaign(orders, ALL_CAMPAIGNS)).toHaveLength(2);
    expect(filterByCampaign(orders, 'c1').map((o) => o.id)).toEqual(['1']);
    expect(filterByCampaign(orders, NO_CAMPAIGN).map((o) => o.id)).toEqual(['2']);
  });

  it('diz no escopo qual recorte de campanha foi aplicado', () => {
    const names = new Map([['c1', 'Natal']]);
    expect(reportScopeLabel('PA 1', ALL_CAMPAIGNS, names)).toBe('PA 1');
    expect(reportScopeLabel('PA 1', NO_CAMPAIGN, names)).toBe('PA 1 · Sem campanha');
    expect(reportScopeLabel('PA 1', 'c1', names)).toBe('PA 1 · Campanha Natal');
  });

  it('reconcilia confirmados, em aberto e cancelados com o total do período', () => {
    const buckets = summarizeByStatus([
      order('1', 'delivered', 100),
      order('2', 'waiting_approval', 50),
      order('3', 'cancelled', 30),
      order('4', 'rejected', 20),
    ]);
    expect(buckets.map((b) => [b.count, b.total])).toEqual([
      [1, 100],
      [1, 50],
      [2, 50],
    ]);
  });

  it('exporta o nome da campanha de cada pedido', () => {
    const rows = buildExportRows(
      [order('1', 'confirmed', 10, 'c1'), order('2', 'confirmed', 20)],
      new Map([['c1', 'Natal']]),
    );
    expect(rows.map((r) => r.Campanha)).toEqual(['Natal', 'Sem campanha']);
  });
});
