import { describe, expect, it } from 'vitest';
import type { QuoteItem } from '@/hooks/quotes/useQuotes';
import { calculateQuoteTotals, savedQuoteCost, savedQuoteMargin } from '@/utils/quote-calculations';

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

  it('não conta o frete repassado como lucro', () => {
    const totals = calculateQuoteTotals({
      ...base,
      items: [item({ unit_cost: 60, quantity: 2 })],
      shippingType: 'fob',
      shippingCost: 50,
    });
    expect(totals.total).toBe(250);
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

describe('savedQuoteCost — margem de orçamento já gravado', () => {
  it('devolve o custo quando todo item tem custo', () => {
    expect(savedQuoteCost({ total_cost: 120, quote_items: [{ unit_cost: 60 }] })).toBe(120);
  });

  it.each([
    ['um item sem custo (total_cost é só parte)', 60, [{ unit_cost: 60 }, { unit_cost: 0 }]],
    ['só o custo da personalização', 15, [{ unit_cost: null }]],
    ['nenhum item', 0, []],
    ['total zerado sem os itens carregados', 0, undefined],
  ])('devolve nulo com %s', (_caso, total_cost, quote_items) => {
    expect(savedQuoteCost({ total_cost, quote_items })).toBeNull();
  });
});

describe('savedQuoteMargin — histórico na mesma régua do editor', () => {
  const quote_items = [{ unit_cost: 60 }];

  it('desconta o custo e o frete repassado', () => {
    expect(
      savedQuoteMargin({ total: 250, total_cost: 120, quote_items, shipping_type: 'fob', shipping_cost: 50 }),
    ).toBeCloseTo(40, 10);
  });

  it('frete por conta do fornecedor não está no total e não é descontado', () => {
    expect(
      savedQuoteMargin({ total: 200, total_cost: 120, quote_items, shipping_type: 'cif', shipping_cost: 50 }),
    ).toBeCloseTo(40, 10);
  });

  it('devolve nulo quando falta custo em algum item', () => {
    expect(
      savedQuoteMargin({ total: 200, total_cost: 60, quote_items: [{ unit_cost: 60 }, { unit_cost: 0 }] }),
    ).toBeNull();
  });
});
