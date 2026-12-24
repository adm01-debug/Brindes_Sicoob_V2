import { describe, expect, it } from 'vitest';
import type { QuoteItem } from '@/hooks/quotes/useQuotes';
import { calculateQuoteTotals } from '@/utils/quote-calculations';

function item(overrides: Partial<QuoteItem> = {}): QuoteItem {
  return {
    product_id: 'produto-1',
    product_name: 'Caneca',
    quantity: 1,
    unit_price: 100,
    personalizations: [],
    ...overrides,
  } as QuoteItem;
}

const base = { negotiationMarkup: 0, discountType: 'amount' as const, discountValue: 0 };

describe('calculateQuoteTotals', () => {
  it('ignora desconto negativo', () => {
    const totals = calculateQuoteTotals({ ...base, items: [item()], discountValue: -50 });
    expect(totals.discountAmount).toBe(0);
    expect(totals.total).toBe(100);
  });

  it('limita o desconto em reais ao subtotal', () => {
    const totals = calculateQuoteTotals({ ...base, items: [item()], discountValue: 150 });
    expect(totals.discountAmount).toBe(100);
    expect(totals.total).toBe(0);
    expect(totals.realDiscountPercent).toBe(100);
  });

  it('limita o desconto percentual a 100%', () => {
    const totals = calculateQuoteTotals({
      ...base,
      items: [item()],
      discountType: 'percent',
      discountValue: 150,
    });
    expect(totals.discountAmount).toBe(100);
    expect(totals.total).toBe(0);
  });

  it('não produz subtotal negativo com quantidade negativa', () => {
    const totals = calculateQuoteTotals({ ...base, items: [item({ quantity: -2 })] });
    expect(totals.realSubtotal).toBe(0);
    expect(totals.subtotal).toBe(0);
    expect(totals.total).toBe(0);
  });

  it('devolve margem nula quando o item não tem custo — nunca 30% estimados', () => {
    const totals = calculateQuoteTotals({ ...base, items: [item()] });
    expect(totals.hasCost).toBe(false);
    expect(totals.totalCost).toBe(0);
    expect(totals.profit).toBeNull();
    expect(totals.marginPercent).toBeNull();
  });

  it('calcula a margem quando todo item tem custo real', () => {
    const totals = calculateQuoteTotals({ ...base, items: [item({ unit_cost: 60, quantity: 2 })] });
    expect(totals.hasCost).toBe(true);
    expect(totals.totalCost).toBe(120);
    expect(totals.profit).toBe(80);
    expect(totals.marginPercent).toBeCloseTo(40, 10);
  });

  it('arredonda o total a centavos', () => {
    const totals = calculateQuoteTotals({
      ...base,
      items: [item({ unit_price: 9.99, quantity: 3 })],
      negotiationMarkup: 7,
      discountType: 'percent',
      discountValue: 3,
    });
    expect(totals.subtotal).toBe(32.07);
    expect(totals.discountAmount).toBe(0.96);
    expect(totals.total).toBe(31.11);
  });
});
