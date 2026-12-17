import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const toastMocks = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  warning: vi.fn(),
}));
vi.mock('sonner', () => ({ toast: toastMocks }));

const serviceMocks = vi.hoisted(() => ({
  listToConsolidate: vi.fn(),
  consolidate: vi.fn(),
}));
vi.mock('@/services/QuoteService', () => ({ QuoteService: serviceMocks }));

const dispatchMock = vi.hoisted(() => vi.fn());
vi.mock('@/services/quoteConsolidationService', () => ({
  dispatchQuoteConsolidation: dispatchMock,
}));

// A coluna de histórico tem query própria; aqui ela é irrelevante.
vi.mock('@/components/orders/ConsolidationHistoryColumn', () => ({
  ConsolidationHistoryColumn: () => null,
}));
vi.mock('@/hooks/quotes/useQuoteConsolidations', () => ({
  QUOTE_CONSOLIDATIONS_KEY: 'quote-consolidations',
}));

import { OrderConsolidationPanel } from '@/components/orders/OrderConsolidationPanel';

const QUOTES = [
  { id: 'q1', quote_number: 'ORC-1', total: 100 },
  { id: 'q2', quote_number: 'ORC-2', total: 200 },
];

function renderPanel() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <OrderConsolidationPanel singularId="singular-1" />
    </QueryClientProvider>,
  );
}

async function selecionarEDisparar() {
  // Os orçamentos da coluna esquerda são Cards clicáveis com "#ORC-x" no texto.
  for (const numero of ['ORC-1', 'ORC-2']) {
    const card = (await screen.findByText(`#${numero}`)).closest('[class*="cursor-pointer"]');
    await userEvent.click(card as HTMLElement);
  }
  await userEvent.click(screen.getByRole('button', { name: /Consolidar Pedidos/i }));
}

describe('SIC-046 — consolidacao desdobra em pedidos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    serviceMocks.listToConsolidate.mockResolvedValue(QUOTES);
  });

  it('converte os orcamentos quando o vinculo ja tem destinos', async () => {
    serviceMocks.consolidate.mockResolvedValue({ id: 'cons-1' });
    dispatchMock.mockResolvedValue({
      status: 'consolidated',
      orders: [{ order_id: 'o1', order_number: 'PED-1', quote_number: 'ORC-1' }],
      failed: [],
    });
    renderPanel();
    await selecionarEDisparar();

    await waitFor(() => expect(dispatchMock).toHaveBeenCalledWith('cons-1', true));
    expect(toastMocks.success).toHaveBeenCalledWith(
      'Orçamentos consolidados e convertidos em 1 pedido(s).',
    );
  });

  it('avisa quando o vinculo ainda nao tem destinos em vez de dizer que o pedido foi gerado', async () => {
    serviceMocks.consolidate.mockResolvedValue({ id: 'cons-2' });
    dispatchMock.mockResolvedValue({ status: 'aguardando_destinos', orders: [], failed: [] });
    renderPanel();
    await selecionarEDisparar();

    await waitFor(() =>
      expect(toastMocks.success).toHaveBeenCalledWith(
        'Orçamentos consolidados. Faltam os destinos para gerar os pedidos.',
      ),
    );
  });

  it('relata os orcamentos que nao viraram pedido', async () => {
    serviceMocks.consolidate.mockResolvedValue({ id: 'cons-3' });
    dispatchMock.mockResolvedValue({
      status: 'aguardando_destinos',
      orders: [],
      failed: [{ quote_id: 'q1', quote_number: 'ORC-1', error: 'sem itens' }],
    });
    renderPanel();
    await selecionarEDisparar();

    await waitFor(() =>
      expect(toastMocks.warning).toHaveBeenCalledWith(
        'Consolidado, mas 1 orçamento(s) não viraram pedido.',
      ),
    );
  });

  it('nao quebra a consolidacao quando o desdobramento falha', async () => {
    serviceMocks.consolidate.mockResolvedValue({ id: 'cons-4' });
    dispatchMock.mockRejectedValue(new Error('RPC indisponivel'));
    renderPanel();
    await selecionarEDisparar();

    await waitFor(() => expect(serviceMocks.consolidate).toHaveBeenCalled());
    expect(toastMocks.error).not.toHaveBeenCalled();
    expect(toastMocks.success).toHaveBeenCalledWith(
      'Orçamentos consolidados. Faltam os destinos para gerar os pedidos.',
    );
  });
});