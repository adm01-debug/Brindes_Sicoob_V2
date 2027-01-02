/**
 * E394 — nenhuma tela mostra número inventado como real: prazo, frete, selo e
 * validade só aparecem com dado de origem; o que é estimativa ou demonstração
 * vem identificado.
 */
import { render, renderHook, screen, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';

const { fetchQuote, toastSuccess } = vi.hoisted(() => ({
  fetchQuote: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock('sonner', () => ({ toast: { success: toastSuccess, error: vi.fn() } }));
vi.mock('@/hooks/useProductImages', () => ({ useProductImages: () => ({ data: [] }) }));
vi.mock('@/hooks/quotes/useQuotes', () => ({
  useQuotes: () => ({ fetchQuote, logQuoteHistory: vi.fn(), reorderQuote: vi.fn() }),
}));
vi.mock('@/hooks/useQuoteApproval', () => ({
  useQuoteApproval: () => ({ generateApprovalLink: vi.fn(), copyToClipboard: vi.fn() }),
}));
vi.mock('@/hooks/quotes/useQuoteCrmSync', () => ({
  useQuoteCrmSync: () => ({ isSyncing: false, syncNow: vi.fn() }),
}));
vi.mock('@/contexts/AuthContext', () => {
  const auth = { user: { id: 'u1', email: 'v@x.com' }, profile: { full_name: 'Vendedor' } };
  return { useAuth: () => auth };
});
vi.mock('@/lib/auth/visibility-scope', () => ({ useSalesScope: () => 'all' }));
vi.mock('@/lib/crm-db', () => ({
  fetchQuoteDirectoryCompanies: vi.fn().mockResolvedValue([]),
  selectCrmById: vi.fn().mockResolvedValue(null),
}));
vi.mock('@/hooks/useQuoteAccessLog', () => ({ registrarAcessoOrcamento: vi.fn() }));

import { ProductQuickView } from '@/components/products/ProductQuickView';
import { DynamicTrustBadges } from '@/components/common/SocialProof';
import { ProposalNotes } from '@/components/pdf/proposal/ProposalNotes';
import type { ProposalTemplateData } from '@/components/pdf/ProposalHtmlTemplate';
import { ConversionFunnel } from '@/components/intelligence/ConversionFunnel';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useQuoteViewData } from '@/pages/quote-view/useQuoteViewData';
import { useQuoteInitialization } from '@/hooks/quote/useQuoteInitialization';
import type { Product } from '@/hooks/useProducts';

function tela(children: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <TooltipProvider>{children}</TooltipProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const produto = {
  id: 'p1',
  name: 'Caneca',
  sku: 'C-1',
  price: 10,
  minQuantity: 25,
  images: [],
  colors: [],
  groups: [],
  materials: [],
  category: { id: 1, name: 'Canecas' },
  supplier: { id: 's1', name: 'Fornecedor' },
  stockStatus: 'in-stock',
  stock: 100,
} as unknown as Product;

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  window.history.replaceState({}, '', '/');
});

describe('visão rápida do produto: prazo', () => {
  const visaoRapida = (leadTimeDays?: number) =>
    tela(<ProductQuickView product={{ ...produto, leadTimeDays }} open onOpenChange={vi.fn()} />);

  it('mostra o prazo cadastrado do produto', () => {
    visaoRapida(12);
    expect(screen.getByTestId('quick-view-delivery-term')).toHaveTextContent('12 dias úteis');
  });

  it.each([undefined, 0])('sem prazo cadastrado (%s) não mostra número', (prazo) => {
    visaoRapida(prazo);
    expect(screen.getByTestId('quick-view-delivery-term')).toHaveTextContent('Consultar prazo');
    expect(screen.queryByText(/dias úteis/)).toBeNull();
  });
});

describe('selo de frete grátis', () => {
  const semFornecedor = { isVerified: false, deliveryDays: null, avgRating: null };

  it('quantidade mínima alta não vira frete grátis', () => {
    tela(<DynamicTrustBadges trust={semFornecedor} productFlags={{ minQuantity: 5000 }} />);
    expect(screen.queryByText('Frete grátis')).toBeNull();
  });

  it('aparece só com a marcação explícita', () => {
    tela(<DynamicTrustBadges trust={semFornecedor} productFlags={{ freeShipping: true }} />);
    expect(screen.getByText('Frete grátis')).toBeTruthy();
  });
});

describe('proposta: prazo e validade', () => {
  it('sem condição registrada escreve "A combinar", sem prazo inventado', () => {
    const data = { items: [], paymentTerms: '', deliveryTime: '', validUntil: '' };
    const { container } = tela(<ProposalNotes data={data as unknown as ProposalTemplateData} />);
    expect(container.textContent).not.toMatch(/15 dias|30 dias|À vista/);
    expect(screen.getAllByText('A combinar')).toHaveLength(4);
  });

  it('orçamento sem validade não ganha "30 dias"', async () => {
    fetchQuote.mockResolvedValue({ id: 'q1', quote_number: 'ORC-1', status: 'sent' });
    const { result } = renderHook(() => useQuoteViewData('q1'));

    await waitFor(() => expect(result.current.proposalData).toBeTruthy());
    expect(result.current.proposalData?.validUntil).toBe('');
  });
});

describe('frete levado ao orçamento', () => {
  it('é anunciado como estimado', async () => {
    const setters = new Proxy({} as Record<string, ReturnType<typeof vi.fn>>, {
      get: (alvo, nome: string) => (alvo[nome] ??= vi.fn()),
    });
    renderHook(() =>
      useQuoteInitialization({
        isEditMode: false,
        fetchQuote: async () => null,
        locationState: null,
        searchParams: new URLSearchParams('frete=50&freteUf=SP'),
        setters: setters as never,
      }),
    );

    await waitFor(() => expect(setters.setShippingCost).toHaveBeenCalledWith(50));
    expect(toastSuccess).toHaveBeenCalledWith(
      expect.stringMatching(/^Frete estimado de SP/),
      expect.anything(),
    );
  });
});

describe('funil de conversão em modo demonstração', () => {
  it('identifica os números como fictícios', async () => {
    window.history.replaceState({}, '', '/admin?demo=1');
    tela(<ConversionFunnel days={30} />);
    expect(screen.getByText('Dados fictícios (demonstração)')).toBeTruthy();
  });
});
