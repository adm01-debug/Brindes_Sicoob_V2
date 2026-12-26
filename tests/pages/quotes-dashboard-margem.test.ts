import { describe, expect, it, vi } from 'vitest';
import type { Quote } from '@/hooks/quotes/useQuotes';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));

import { approvedProfit } from '@/pages/quotes-dashboard/useQuotesDashboard';

const quote = (total: number, total_cost: number, costs: number[]) =>
  ({ total, total_cost, quote_items: costs.map((unit_cost) => ({ unit_cost })) }) as unknown as Quote;

describe('approvedProfit — rentabilidade do painel de orçamentos', () => {
  it('soma só os aprovados com custo completo e conta os demais', () => {
    expect(approvedProfit([quote(100, 60, [60]), quote(500, 0, [0])])).toEqual({
      totalProfit: 40,
      averageMargin: 40,
      quotesWithoutCost: 1,
    });
  });

  it('não estima lucro quando nenhum aprovado tem custo', () => {
    expect(approvedProfit([quote(500, 0, [0])])).toEqual({
      totalProfit: null,
      averageMargin: null,
      quotesWithoutCost: 1,
    });
  });
});
