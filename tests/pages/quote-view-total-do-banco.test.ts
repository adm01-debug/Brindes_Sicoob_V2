import { describe, expect, it } from 'vitest';
import { quoteTotalsFromDatabase } from '@/pages/quote-view/useQuoteViewData';
import type { Quote } from '@/hooks/quotes/useQuotes';

function quote(overrides: Partial<Quote>): Quote {
  return { status: 'sent', subtotal: 0, discount_percent: 0, discount_amount: 0, total: 0, ...overrides };
}

describe('PDF do orçamento (EXT-AUD10-02)', () => {
  it('usa o subtotal gravado, que já inclui a margem de negociação', () => {
    // 1000 real + 10% de markup = 1100 apresentado; o cálculo local somava 1000.
    const totais = quoteTotalsFromDatabase(
      quote({ subtotal: 1100, total: 1100, negotiation_markup_percent: 10 }),
    );
    expect(totais.subtotal).toBe(1100);
  });

  it('usa o desconto em reais gravado em vez de recalcular pelo percentual', () => {
    const totais = quoteTotalsFromDatabase(
      quote({ subtotal: 1100, discount_percent: 10, discount_amount: 110, total: 990 }),
    );
    expect(totais.discount).toBe(110);
  });

  it('usa o total gravado, que já traz o frete fob embutido', () => {
    const totais = quoteTotalsFromDatabase(
      quote({ subtotal: 1100, total: 1180, shipping_type: 'fob', shipping_cost: 80 }),
    );
    expect(totais.total).toBe(1180);
  });

  it('não quebra com registro legado sem totais', () => {
    const totais = quoteTotalsFromDatabase(
      quote({ subtotal: null as unknown as number, total: null as unknown as number }),
    );
    expect(totais).toEqual({ subtotal: 0, discount: 0, total: 0 });
  });
});
