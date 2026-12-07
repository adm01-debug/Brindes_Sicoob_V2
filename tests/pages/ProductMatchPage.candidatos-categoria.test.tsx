/**
 * Teto de 500 produtos escondia metade do catálogo do Match.
 *
 * `useProducts({ limit: 500 })` trazia só os 500 primeiros itens (o catálogo tem
 * mais de 6.100). Produto de outra faixa nunca aparecia como idêntico nem como
 * similar. Agora os itens da mesma categoria são buscados na origem.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  useProducts: vi.fn(),
  fetchPromobrindProducts: vi.fn(),
  produtos: [] as unknown[],
}));

vi.mock('@/hooks/useProducts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useProducts')>();
  return { ...actual, useProducts: mocks.useProducts };
});

vi.mock('@/lib/external-db', () => ({
  fetchPromobrindProducts: mocks.fetchPromobrindProducts,
}));

vi.mock('@/components/seo/PageSEO', () => ({ PageSEO: () => null }));

vi.mock('@/pages/product-match/ProductSearchPanel', () => ({
  ProductSearchPanel: ({ products, onSelect }: { products: Array<{ id: string; name: string }>; onSelect: (p: unknown) => void }) => (
    <button
      type="button"
      data-testid="selecionar-primeiro"
      onClick={() => onSelect(products[0])}
    >
      selecionar
    </button>
  ),
}));

import ProductMatchPage from '@/pages/ProductMatchPage';

const PRODUTO_A = {
  id: 'a',
  name: 'Caneca do catálogo geral',
  sku: 'A-1',
  price: 19.9,
  stock_quantity: 10,
  category_id: 'cat-1',
  main_category_id: 'cat-1',
  supplier_id: 'sup-1',
  is_active: true,
  images: [],
  colors: [],
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ProductMatchPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ProductMatchPage: candidatos vêm da categoria do produto, não só dos 500 primeiros', () => {
  beforeEach(() => {
    cleanup();
    mocks.useProducts.mockReset();
    mocks.fetchPromobrindProducts.mockReset();
    mocks.fetchPromobrindProducts.mockResolvedValue([]);
    mocks.produtos = [PRODUTO_A];
    mocks.useProducts.mockReturnValue({
      data: [PRODUTO_A],
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    });
    window.history.replaceState({}, '', '/match');
  });

  it('ao escolher o produto consulta a origem pela categoria dele', async () => {
    renderPage();
    await act(async () => {
      screen.getByTestId('selecionar-primeiro').click();
    });

    expect(mocks.fetchPromobrindProducts).toHaveBeenCalledWith({
      filters: { main_category_id: 'cat-1' },
      limit: 1000,
    });
  });

  it('produto sem categoria não dispara consulta extra', async () => {
    const semCategoria = { ...PRODUTO_A, category_id: undefined, main_category_id: undefined };
    mocks.produtos = [semCategoria];
    mocks.useProducts.mockReturnValue({
      data: [semCategoria],
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    });

    renderPage();
    await act(async () => {
      screen.getByTestId('selecionar-primeiro').click();
    });

    expect(mocks.fetchPromobrindProducts).not.toHaveBeenCalled();
  });
});
