/**
 * FE-112 / PR #112: os `applyQuote*` só atribuíam quando o campo vinha
 * preenchido (`if (quote.campo)`), então abrir outro orçamento na mesma
 * montagem herdava empresa, contato, desconto, markup, condição de pagamento,
 * frete, itens, etiquetas, campanha e entrega do orçamento anterior. O vendedor
 * via dados de outro cliente na tela do cliente novo.
 *
 * Cobre também a perda de `location`/`budgetCode` na importação do simulador:
 * o wizard mandava a localização da gravação e o código de orçamento, e
 * `mapSimulatorPersonalization` jogava fora, deixando `notes` vazio.
 */
import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useQuoteInitialization } from '@/hooks/quote/useQuoteInitialization';

function createSetters() {
  const calls = new Map<string, ReturnType<typeof vi.fn>>();
  const setters = new Proxy(
    {},
    {
      get: (_target, property: string) => {
        if (!calls.has(property)) calls.set(property, vi.fn());
        return calls.get(property);
      },
    },
  );
  return { setters, call: (name: string) => calls.get(name) ?? vi.fn() };
}

function params(fetchQuote: ReturnType<typeof vi.fn>, setters: object, quoteId = 'quote-1') {
  return {
    isEditMode: true,
    quoteId,
    reloadKey: 0,
    fetchQuote,
    locationState: null,
    searchParams: new URLSearchParams(),
    setters,
  } as never;
}

const ORCAMENTO_CHEIO = {
  id: 'quote-1',
  client_id: 'empresa-1',
  client_company: 'Cliente Alfa',
  client_name: 'Ana Alfa',
  client_email: 'ana@alfa.com',
  client_cnpj: '00.000.000/0001-00',
  status: 'draft',
  discount_percent: 12,
  discount_amount: 0,
  negotiation_markup_percent: 8,
  payment_terms: '30/60',
  shipping_type: 'CIF',
  shipping_cost: 250,
  campaign_id: 'campanha-1',
  delivery_time: 'date:2026-12-30',
  items: [{ product_id: 'p1', product_name: 'Caneca', quantity: 10, unit_price: 20 }],
  tags: ['urgente'],
  subtotal: 200,
  total: 200,
};

/** Mesmo status, outro cliente: tudo que o anterior tinha, este não tem. */
const ORCAMENTO_VAZIO = {
  id: 'quote-2',
  client_id: 'empresa-2',
  status: 'draft',
  discount_percent: 0,
  discount_amount: 0,
  subtotal: 0,
  total: 0,
};

describe('trocar de orçamento na mesma montagem', () => {
  it('zera empresa e contato quando o orçamento novo não os tem', async () => {
    const fetchQuote = vi
      .fn()
      .mockResolvedValueOnce(ORCAMENTO_CHEIO)
      .mockResolvedValueOnce(ORCAMENTO_VAZIO);
    const { setters, call } = createSetters();

    const { rerender } = renderHook(
      ({ quoteId }) => useQuoteInitialization(params(fetchQuote, setters, quoteId)),
      { initialProps: { quoteId: 'quote-1' } },
    );
    await waitFor(() => expect(call('setCompanyInfo')).toHaveBeenCalled());
    expect(call('setCompanyInfo')).toHaveBeenLastCalledWith(
      expect.objectContaining({ name: 'Cliente Alfa' }),
    );

    rerender({ quoteId: 'quote-2' });
    await waitFor(() => expect(fetchQuote).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(call('setCompanyInfo')).toHaveBeenLastCalledWith(null));
    expect(call('setContactInfo')).toHaveBeenLastCalledWith(null);
  });

  it('zera desconto, markup, pagamento, frete, campanha, itens e etiquetas', async () => {
    const fetchQuote = vi
      .fn()
      .mockResolvedValueOnce(ORCAMENTO_CHEIO)
      .mockResolvedValueOnce(ORCAMENTO_VAZIO);
    const { setters, call } = createSetters();

    const { rerender } = renderHook(
      ({ quoteId }) => useQuoteInitialization(params(fetchQuote, setters, quoteId)),
      { initialProps: { quoteId: 'quote-1' } },
    );
    await waitFor(() => expect(call('setPaymentTerms')).toHaveBeenCalledWith('30/60'));

    rerender({ quoteId: 'quote-2' });
    await waitFor(() => expect(fetchQuote).toHaveBeenCalledTimes(2));

    await waitFor(() => expect(call('setPaymentTerms')).toHaveBeenLastCalledWith(''));
    expect(call('setDiscountType')).toHaveBeenLastCalledWith('percent');
    expect(call('setDiscountValue')).toHaveBeenLastCalledWith(0);
    expect(call('setNegotiationMarkup')).toHaveBeenLastCalledWith(0);
    expect(call('setShippingType')).toHaveBeenLastCalledWith('');
    expect(call('setShippingCost')).toHaveBeenLastCalledWith(0);
    expect(call('setCampaignId')).toHaveBeenLastCalledWith('');
    expect(call('setItems')).toHaveBeenLastCalledWith([]);
    expect(call('setTags')).toHaveBeenLastCalledWith([]);
  });

  it('zera a entrega: volta para prazo e larga a data do orçamento anterior', async () => {
    const fetchQuote = vi
      .fn()
      .mockResolvedValueOnce(ORCAMENTO_CHEIO)
      .mockResolvedValueOnce(ORCAMENTO_VAZIO);
    const { setters, call } = createSetters();

    const { rerender } = renderHook(
      ({ quoteId }) => useQuoteInitialization(params(fetchQuote, setters, quoteId)),
      { initialProps: { quoteId: 'quote-1' } },
    );
    await waitFor(() => expect(call('setDeliveryMode')).toHaveBeenCalledWith('data'));

    rerender({ quoteId: 'quote-2' });
    await waitFor(() => expect(fetchQuote).toHaveBeenCalledTimes(2));

    await waitFor(() => expect(call('setDeliveryMode')).toHaveBeenLastCalledWith('prazo'));
    expect(call('setDeliveryDate')).toHaveBeenLastCalledWith(undefined);
    expect(call('setDeliveryTime')).toHaveBeenLastCalledWith('');
  });

  it('larga a data quando o orçamento novo é por prazo, não por data', async () => {
    const fetchQuote = vi
      .fn()
      .mockResolvedValueOnce(ORCAMENTO_CHEIO)
      .mockResolvedValueOnce({ ...ORCAMENTO_VAZIO, delivery_time: '15 dias úteis' });
    const { setters, call } = createSetters();

    const { rerender } = renderHook(
      ({ quoteId }) => useQuoteInitialization(params(fetchQuote, setters, quoteId)),
      { initialProps: { quoteId: 'quote-1' } },
    );
    await waitFor(() => expect(call('setDeliveryMode')).toHaveBeenCalledWith('data'));

    rerender({ quoteId: 'quote-2' });
    await waitFor(() => expect(fetchQuote).toHaveBeenCalledTimes(2));

    await waitFor(() => expect(call('setDeliveryTime')).toHaveBeenLastCalledWith('15 dias úteis'));
    expect(call('setDeliveryMode')).toHaveBeenLastCalledWith('prazo');
    expect(call('setDeliveryDate')).toHaveBeenLastCalledWith(undefined);
  });
});

/** Nota da primeira gravação do primeiro item da última chamada a `setItems`. */
function notaDaPrimeiraGravacao(setItems: ReturnType<typeof vi.fn>): string | undefined {
  const chamadas = setItems.mock.calls;
  const ultima = chamadas[chamadas.length - 1] as
    | [Array<{ personalizations?: Array<{ notes?: string }> }>]
    | undefined;
  return ultima?.[0]?.[0]?.personalizations?.[0]?.notes;
}

describe('importação do simulador', () => {
  const simulacao = {
    product: { id: 'p1', name: 'Caneca', sku: 'CAN-1', price: 20 },
    quantity: 100,
    personalizations: [
      {
        technique: { id: 't1', name: 'Serigrafia' },
        location: { locationName: 'Frente', locationCode: 'FRT' },
        specs: { colors: 2, width: 8, height: 5 },
        pricing: { setupPrice: 90, unitPrice: 1.2, totalPrice: 210, budgetCode: 'SERI-02' },
      },
    ],
  };

  function simulatorParams(setters: object, personalizations: unknown[]) {
    return {
      isEditMode: false,
      quoteId: undefined,
      reloadKey: 0,
      fetchQuote: vi.fn(),
      locationState: {
        fromSimulator: true,
        simulationData: { ...simulacao, personalizations },
      },
      searchParams: new URLSearchParams(),
      setters,
    } as never;
  }

  it('leva a localização e o código de orçamento para as notas da gravação', async () => {
    const { setters, call } = createSetters();
    renderHook(() => useQuoteInitialization(simulatorParams(setters, simulacao.personalizations)));

    await waitFor(() => expect(call('setItems')).toHaveBeenCalled());
    // Mesmo formato que o caminho manual grava em QuoteProductCustomization.tsx.
    expect(notaDaPrimeiraGravacao(call('setItems'))).toBe('Frente — SERI-02 | 8×5cm');
  });

  it('não inventa nota quando o simulador não manda localização', async () => {
    const { setters, call } = createSetters();
    renderHook(() =>
      useQuoteInitialization(
        simulatorParams(setters, [
          {
            technique: { id: 't1', name: 'Serigrafia' },
            specs: { colors: 2, width: 8, height: 5 },
            pricing: { setupPrice: 90, unitPrice: 1.2, totalPrice: 210 },
          },
        ]),
      ),
    );

    await waitFor(() => expect(call('setItems')).toHaveBeenCalled());
    expect(notaDaPrimeiraGravacao(call('setItems'))).toBeUndefined();
  });

  it('registra o código da tabela quando o simulador só manda ele', async () => {
    // Formato do `ProductPriceSimulator`: não tem localização nem medidas, só o
    // `tableCode` casado por cores + tamanho. Sem este caso, a correção de
    // FE-087 no emissor passaria sem ninguém provar que vira nota.
    const { setters, call } = createSetters();
    renderHook(() =>
      useQuoteInitialization(
        simulatorParams(setters, [
          {
            technique: { id: 't1', name: 'Serigrafia' },
            specs: { colors: 2 },
            pricing: { budgetCode: 'SERI-02' },
          },
        ]),
      ),
    );

    await waitFor(() => expect(call('setItems')).toHaveBeenCalled());
    expect(notaDaPrimeiraGravacao(call('setItems'))).toBe('SERI-02');
  });
});
