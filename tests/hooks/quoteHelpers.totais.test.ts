import { describe, expect, it } from 'vitest';
import type { QuoteItem } from '@/hooks/quotes/quoteTypes';
import { buildInsertPayload, calculateQuoteTotals } from '@/hooks/quotes/quoteHelpers';
import { calculateQuoteTotals as calcularTotaisDaTela } from '@/utils/quote-calculations';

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

describe('totais do payload gravado', () => {
  it('não estima custo: item sem unit_cost tem custo zero, não 70% do preço', () => {
    const totais = calculateQuoteTotals({}, [item({ quantity: 2 })]);
    expect(totais.totalCost).toBe(0);
  });

  it('soma o custo real quando o item tem custo cadastrado', () => {
    const totais = calculateQuoteTotals({}, [item({ quantity: 2, unit_cost: 42.5 })]);
    expect(totais.totalCost).toBe(85);
  });

  it('ignora desconto negativo', () => {
    const totais = calculateQuoteTotals({}, [item()], 0, 'amount', -50);
    expect(totais.discountAmount).toBe(0);
    expect(totais.total).toBe(100);
  });

  it('limita o desconto em reais ao subtotal, como a RPC save_quote_atomic', () => {
    const totais = calculateQuoteTotals({}, [item()], 0, 'amount', 150);
    expect(totais.discountAmount).toBe(100);
    expect(totais.total).toBe(0);
  });

  it('limita o desconto percentual a 100%', () => {
    const totais = calculateQuoteTotals({}, [item()], 0, 'percent', 150);
    expect(totais.discountAmount).toBe(100);
    expect(totais.total).toBe(0);
  });

  it('não produz subtotal negativo com quantidade negativa', () => {
    const totais = calculateQuoteTotals({}, [item({ quantity: -2 })]);
    expect(totais.realSubtotal).toBe(0);
    expect(totais.total).toBe(0);
  });

  it('grava o percentual de desconto dentro de 0..100', () => {
    const totais = { subtotal: 100, discountAmount: 100, total: 0, totalCost: 0 };
    expect(buildInsertPayload({ discount_percent: 150 }, 'u1', null, totais).discount_percent).toBe(100);
    expect(buildInsertPayload({ discount_percent: -5 }, 'u1', null, totais).discount_percent).toBe(0);
  });

  it('o número gravado é o mesmo que a tela mostra', () => {
    const items = [item({ quantity: 3, unit_price: 9.99, unit_cost: 4.5 })];
    const entrada = {
      negotiationMarkup: 7,
      discountType: 'percent' as const,
      discountValue: 3,
      shippingCost: 25,
      shippingType: 'fob',
    };
    const tela = calcularTotaisDaTela({ ...entrada, items });
    const payload = calculateQuoteTotals(
      { shipping_type: entrada.shippingType, shipping_cost: entrada.shippingCost },
      items,
      entrada.negotiationMarkup,
      entrada.discountType,
      entrada.discountValue,
    );

    expect(payload.subtotal).toBe(tela.subtotal);
    expect(payload.discountAmount).toBe(tela.discountAmount);
    expect(payload.total).toBe(tela.total);
    expect(payload.totalCost).toBe(tela.totalCost);
    expect(payload.realDiscountPercent).toBe(tela.realDiscountPercent);
  });
});
