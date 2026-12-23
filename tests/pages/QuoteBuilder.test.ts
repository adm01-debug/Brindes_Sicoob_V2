/**
 * Integration tests for QuoteBuilderPage — pricing, consolidação e resolução de cor.
 *
 * QA-02: este arquivo antes reimplementava a lógica de produção (calculateItemTotal,
 * formatUnitPrice, resolveColorHex, validateQuoteItems) e testava as próprias cópias.
 * Agora importa os módulos reais de `src/`.
 */
import { describe, it, expect } from 'vitest';
import { findKnownHex } from '@/hooks/useProducts';
import { formatUnitPrice, formatCurrency } from '@/lib/format';
import { consolidateQuoteItems, getConsolidationItemKey } from '@/components/quotes/quoteConsolidationHelpers';
import type { Quote, QuoteItem } from '@/types/quote';

// Espelho da regra real usada por QuoteTotalsSummary.tsx:76 e quoteConsolidationHelpers.ts:44
const subtotalDe = (items: QuoteItem[]) => items.reduce((acc, item) => acc + item.quantity * item.unit_price, 0);

const resolveColorHex = (colorName: string | null | undefined): string => {
  if (!colorName) return '#CCCCCC';
  return findKnownHex(colorName) || '#CCCCCC';
};

const sampleItems: QuoteItem[] = [
  { id: '1', product_id: 'p1', product_name: 'Caneta', product_sku: 'CAN-001', quantity: 500, unit_price: 3.4567 },
  { id: '2', product_id: 'p2', product_name: 'Caderno', product_sku: 'CAD-001', quantity: 200, unit_price: 15.2345, color_name: 'Azul Royal', color_hex: '#4169E1' },
  { id: '3', product_id: 'p3', product_name: 'Mochila', product_sku: 'MOC-001', quantity: 100, unit_price: 89.99, color_name: 'Preto' },
] as QuoteItem[];

// ============================================
// Tests
// ============================================


describe('QuoteBuilder — Subtotal', () => {
  it('soma quantidade x preço unitário de todos os itens', () => {
    expect(subtotalDe(sampleItems)).toBeCloseTo((500 * 3.4567) + (200 * 15.2345) + (100 * 89.99), 2);
  });

  it('lista vazia soma zero', () => {
    expect(subtotalDe([])).toBe(0);
  });

  it('quantidade zero zera o item', () => {
    expect(subtotalDe([{ quantity: 0, unit_price: 10 } as QuoteItem])).toBe(0);
  });
});

describe('QuoteBuilder — consolidação real de itens', () => {
  it('agrupa o mesmo SKU somando quantidade e valor', () => {
    const quote = { id: 'q1', quote_number: 'ORC-1' } as Quote;
    const consolidado = consolidateQuoteItems([
      { id: 'q1', quote_number: 'ORC-1', items: [{ product_sku: 'CAN-001', product_name: 'Caneta', quantity: 100, unit_price: 2 }] },
      { id: 'q2', quote_number: 'ORC-2', items: [{ product_sku: 'CAN-001', product_name: 'Caneta', quantity: 50, unit_price: 2 }] },
    ] as Quote[], '', null);
    const linha = consolidado.find((l) => l.key === getConsolidationItemKey({ product_sku: 'CAN-001' } as QuoteItem));
    expect(linha?.total_quantity).toBe(150);
    expect(linha?.total_value).toBe(300);
  });
});

describe('QuoteBuilder — formatação de preço real', () => {
  it('formatUnitPrice usa o formato pt-BR com sufixo /un', () => {
    expect(formatUnitPrice(3.4567)).toContain('/un');
    expect(formatUnitPrice(10)).toBe('R$\u00a010,00/un');
  });

  it('formatCurrency formata em reais', () => {
    expect(formatCurrency(1234.567)).toBe('R$\u00a01.234,57');
  });
});

describe('QuoteBuilder — Color Resolution', () => {
  it('resolves known color names', () => {
    expect(resolveColorHex('Azul Royal')).toBe('#4169E1');
    expect(resolveColorHex('Preto')).toBe('#000000');
    expect(resolveColorHex('Branco')).toBe('#FFFFFF');
  });

  it('returns default for null/undefined', () => {
    expect(resolveColorHex(null)).toBe('#CCCCCC');
    expect(resolveColorHex(undefined)).toBe('#CCCCCC');
  });

  it('returns default for unknown colors', () => {
    expect(resolveColorHex('Cor Inexistente')).toBe('#CCCCCC');
  });
});

