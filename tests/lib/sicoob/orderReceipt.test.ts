import { describe, expect, it } from 'vitest';
import {
  buildReceiptLines,
  canReceiveInStatus,
  itemTotals,
  validateReceiptNotes,
  validateReceiptProof,
} from '@/lib/sicoob/orderReceipt';

const caneta = { id: 'i1', product_name: 'Caneta', quantity: 10 };
const mochila = { id: 'i2', product_name: 'Mochila', quantity: 5 };
const items = [caneta, mochila];
const recorded = [
  { order_item_id: 'i1', received_quantity: 6, damaged_quantity: 1, missing_quantity: 2 },
];

describe('conferência de recebimento (SIC-131)', () => {
  it('soma o que já foi conferido e calcula o pendente', () => {
    expect(itemTotals(caneta, recorded)).toEqual({
      received: 6,
      damaged: 1,
      missing: 2,
      pending: 1,
    });
    expect(itemTotals(mochila, recorded).pending).toBe(5);
  });

  it('envia só os itens preenchidos', () => {
    expect(
      buildReceiptLines(items, recorded, { i2: { received: '4', damaged: '', missing: '1' } }),
    ).toEqual({
      lines: [{ order_item_id: 'i2', received: 4, damaged: 0, missing: 1 }],
      error: null,
    });
  });

  it.each([
    [{}, 'ao menos um item'],
    [{ i1: { received: '2', damaged: '', missing: '' } }, 'só faltam conferir 1'],
    [{ i2: { received: '1.5', damaged: '', missing: '' } }, 'números inteiros'],
    [{ i2: { received: '-1', damaged: '', missing: '' } }, 'números inteiros'],
  ])('recusa %j', (draft, message) => {
    const result = buildReceiptLines(items, recorded, draft);
    expect(result.lines).toEqual([]);
    expect(result.error).toContain(message);
  });

  it('exige observação quando há divergência', () => {
    const line = { order_item_id: 'i2', received: 4, damaged: 1, missing: 0 };
    const lines = [line];
    expect(validateReceiptNotes(lines, 'curta')).not.toBeNull();
    expect(validateReceiptNotes(lines, 'caixa amassada')).toBeNull();
    expect(validateReceiptNotes([{ ...line, damaged: 0 }], '')).toBeNull();
  });

  it('valida o comprovante', () => {
    expect(validateReceiptProof(null)).not.toBeNull();
    expect(
      validateReceiptProof(new File(['x'], 'a.pdf', { type: 'application/pdf' })),
    ).not.toBeNull();
    expect(validateReceiptProof(new File(['x'], 'a.png', { type: 'image/png' }))).toBeNull();
  });

  it('só libera depois do envio', () => {
    expect(canReceiveInStatus('in_production')).toBe(false);
    expect(canReceiveInStatus('in_transit')).toBe(true);
    expect(canReceiveInStatus('delivered')).toBe(true);
    expect(canReceiveInStatus('cancelled')).toBe(false);
  });
});
