/**
 * FE-112 / PR #112: o rascunho local guardava 8 campos e restaurava os mesmos 8,
 * mas a tela tem 22. Contato, empresa, validade em dias, markup de negociação,
 * condição de pagamento, entrega, frete e impostos ficavam de fora — e o toast
 * dizia "Rascunho restaurado!" igual, então o vendedor reabria achando que
 * estava tudo lá e refazia as condições comerciais sem perceber.
 *
 * O teste é de ida e volta: monta o rascunho do estado, passa por JSON (é assim
 * que ele vai para o localStorage) e restaura. Campo que não voltar acusa aqui.
 */
import { describe, expect, it, vi } from 'vitest';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { montarRascunhoDoOrcamento, restoreQuoteDraft } from '@/pages/QuoteBuilderPage';

const ESTADO_PREENCHIDO = {
  clientId: 'empresa-1',
  contactId: 'contato-1',
  companyInfo: { id: 'empresa-1', name: 'Cliente Alfa', cnpj: '00.000.000/0001-00' },
  contactInfo: { id: 'contato-1', name: 'Ana Alfa', email: 'ana@alfa.com' },
  validityDays: '15',
  validUntil: '2027-01-20',
  discountType: 'amount',
  discountValue: 350,
  negotiationMarkup: 8,
  notes: 'Entregar no CD',
  internalNotes: 'Margem apertada',
  campaignId: 'campanha-1',
  paymentTerms: '30/60/90',
  deliveryMode: 'data',
  deliveryDate: new Date('2026-12-30T12:00:00.000Z'),
  deliveryTime: 'date:2026-12-30',
  shippingType: 'CIF',
  shippingCost: 250,
  taxesIncluded: 'ICMS',
  taxesPending: 'IPI',
  items: [{ product_id: 'p1', product_name: 'Caneca', quantity: 10, unit_price: 20 }],
  tags: ['urgente', 'recompra'],
};

/** Espiões no lugar dos setters: registra o que `restoreQuoteDraft` devolveu. */
function createStateSpy() {
  const recebido: Record<string, unknown> = {};
  const state = new Proxy(
    {},
    {
      get: (_target, property: string) => {
        if (!property.startsWith('set')) return undefined;
        const campo = property.slice(3, 4).toLowerCase() + property.slice(4);
        return (value: unknown) => {
          recebido[campo] = value;
        };
      },
    },
  );
  return { state, recebido };
}

function roundTrip(estado: Record<string, unknown>) {
  const rascunho = montarRascunhoDoOrcamento(estado as never);
  const serializado = JSON.parse(JSON.stringify(rascunho)) as Record<string, unknown>;
  const { state, recebido } = createStateSpy();
  restoreQuoteDraft(state as never, serializado);
  return { rascunho, serializado, recebido };
}

describe('rascunho do orçamento — ida e volta', () => {
  it('guarda todos os campos que a tela edita', () => {
    const rascunho = montarRascunhoDoOrcamento(ESTADO_PREENCHIDO as never);
    // A lista de campos é o contrato do rascunho: campo novo na tela tem que
    // entrar aqui, senão some no "Rascunho restaurado!".
    expect(Object.keys(rascunho).sort()).toEqual(
      [
        'campaignId',
        'clientId',
        'companyInfo',
        'contactId',
        'contactInfo',
        'deliveryDate',
        'deliveryMode',
        'deliveryTime',
        'discountType',
        'discountValue',
        'internalNotes',
        'items',
        'negotiationMarkup',
        'notes',
        'paymentTerms',
        'shippingCost',
        'shippingType',
        'tags',
        'taxesIncluded',
        'taxesPending',
        'validUntil',
        'validityDays',
      ].sort(),
    );
  });

  it('devolve cada campo guardado, sem perder nenhum no caminho', () => {
    const { rascunho, recebido } = roundTrip(ESTADO_PREENCHIDO);

    for (const campo of Object.keys(rascunho)) {
      expect(recebido, `campo "${campo}" não foi restaurado`).toHaveProperty(campo);
    }
  });

  it('restaura os valores, não apenas as chaves', () => {
    const { recebido } = roundTrip(ESTADO_PREENCHIDO);

    expect(recebido.clientId).toBe('empresa-1');
    expect(recebido.contactId).toBe('contato-1');
    expect(recebido.companyInfo).toEqual(
      expect.objectContaining({ id: 'empresa-1', name: 'Cliente Alfa' }),
    );
    expect(recebido.contactInfo).toEqual(
      expect.objectContaining({ id: 'contato-1', name: 'Ana Alfa' }),
    );
    expect(recebido.validityDays).toBe('15');
    expect(recebido.validUntil).toBe('2027-01-20');
    expect(recebido.discountType).toBe('amount');
    expect(recebido.discountValue).toBe(350);
    expect(recebido.negotiationMarkup).toBe(8);
    expect(recebido.campaignId).toBe('campanha-1');
    expect(recebido.paymentTerms).toBe('30/60/90');
    expect(recebido.deliveryMode).toBe('data');
    expect(recebido.deliveryTime).toBe('date:2026-12-30');
    expect(recebido.shippingType).toBe('CIF');
    expect(recebido.shippingCost).toBe(250);
    expect(recebido.taxesIncluded).toBe('ICMS');
    expect(recebido.taxesPending).toBe('IPI');
    expect(recebido.tags).toEqual(['urgente', 'recompra']);
    expect(recebido.items).toHaveLength(1);
  });

  it('traz a data de entrega de volta como Date, não como string do JSON', () => {
    const { serializado, recebido } = roundTrip(ESTADO_PREENCHIDO);

    // No localStorage a data vira string ISO; na tela precisa voltar Date.
    expect(typeof serializado.deliveryDate).toBe('string');
    expect(recebido.deliveryDate).toBeInstanceOf(Date);
    expect((recebido.deliveryDate as Date).toISOString()).toBe('2026-12-30T12:00:00.000Z');
  });

  it('não quebra com rascunho vazio ou com lixo', () => {
    const { state, recebido } = createStateSpy();
    restoreQuoteDraft(state as never, {
      discountValue: 'muito',
      deliveryDate: 'nao-e-data',
      companyInfo: { semId: true },
      tags: ['ok', 42],
      validityDays: null,
    });

    expect(recebido.discountValue).toBe(0);
    expect(recebido.deliveryDate).toBeUndefined();
    expect(recebido.companyInfo).toBeNull();
    expect(recebido.tags).toEqual(['ok']);
    expect(recebido.validityDays).toBe('7');
    expect(recebido.deliveryMode).toBe('prazo');
  });
});
