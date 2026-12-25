import { beforeEach, describe, expect, it, vi } from 'vitest';

const range = vi.hoisted(() => vi.fn());
const order = vi.hoisted(() => vi.fn());
const select = vi.hoisted(() => vi.fn());
const from = vi.hoisted(() => vi.fn());

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from } }));

import {
  CRM_DEALS_MAX_ROWS,
  crmDealEventActionLabel,
  listCrmDeals,
} from '@/services/crmDealsService';

function pageOf(count: number, offset = 0) {
  return Array.from({ length: count }, (_, i) => ({ id: `deal-${offset + i}` }));
}

beforeEach(() => {
  vi.clearAllMocks();
  const chain = {
    select: (...args: unknown[]) => { select(...args); return chain; },
    order: (...args: unknown[]) => { order(...args); return chain; },
    range: (...args: unknown[]) => range(...args),
  };
  from.mockReturnValue(chain);
});

describe('listCrmDeals', () => {
  it('percorre todas as páginas com ordenação estável e devolve a lista completa', async () => {
    range
      .mockResolvedValueOnce({ data: pageOf(2, 0), error: null })
      .mockResolvedValueOnce({ data: pageOf(1, 2), error: null });

    const deals = await listCrmDeals(2);

    expect(deals.map((d) => d.id)).toEqual(['deal-0', 'deal-1', 'deal-2']);
    expect(order).toHaveBeenCalledWith('created_at', { ascending: false });
    expect(order).toHaveBeenCalledWith('id', { ascending: false });
    expect(range).toHaveBeenNthCalledWith(1, 0, 1);
    expect(range).toHaveBeenNthCalledWith(2, 2, 3);
  });

  it('propaga o erro do banco em vez de devolver lista vazia silenciosa', async () => {
    range.mockResolvedValueOnce({ data: null, error: { message: 'permission denied' } });
    await expect(listCrmDeals(2)).rejects.toThrow('permission denied');
  });

  it('falha explicitamente quando a base excede o limite seguro de linhas', async () => {
    range.mockImplementation((fromRow: number) => Promise.resolve({ data: pageOf(1000, fromRow), error: null }));
    await expect(listCrmDeals(5000)).rejects.toThrow(`excede ${CRM_DEALS_MAX_ROWS}`);
    expect(range).toHaveBeenCalledTimes(CRM_DEALS_MAX_ROWS / 1000);
  });
});

describe('crmDealEventActionLabel (EDG-13)', () => {
  it('traduz as ações gravadas pelo banco', () => {
    expect(crmDealEventActionLabel('criou')).toBe('Criou o negócio');
    expect(crmDealEventActionLabel('atualizou')).toBe('Atualizou o negócio');
    expect(crmDealEventActionLabel('sem_mudanca')).toBe('Sem mudança');
  });

  it('devolve a ação crua quando aparece uma nova', () => {
    expect(crmDealEventActionLabel('reabriu')).toBe('reabriu');
  });
});
