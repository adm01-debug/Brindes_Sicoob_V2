/**
 * Falha do catálogo externo não é catálogo fictício.
 *
 * `ProductMatchPage` caía em `MOCK_MATCH_PRODUCTS` sempre que `dbProducts`
 * voltava vazio — inclusive quando a consulta ao catálogo externo FALHAVA. O
 * vendedor via 96 produtos inventados, com preço e SKU plausíveis, sem nenhum
 * aviso: indistinguível de dado verdadeiro, e levável para o cliente.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({ useProducts: vi.fn() }));

vi.mock('@/hooks/useProducts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useProducts')>();
  return { ...actual, useProducts: mocks.useProducts };
});

vi.mock('@/components/seo/PageSEO', () => ({ PageSEO: () => null }));

import ProductMatchPage from '@/pages/ProductMatchPage';

const UM_PRODUTO_FICTICIO = 'Tábua de Churrasco Personalizada';

function cenario({
  data = [],
  isLoading = false,
  isError = false,
  error = null as Error | null,
}) {
  mocks.useProducts.mockReturnValue({ data, isLoading, isError, error, refetch: vi.fn() });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ProductMatchPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ProductMatchPage: catálogo indisponível não vira catálogo fictício', () => {
  beforeEach(() => {
    cleanup();
    mocks.useProducts.mockReset();
    window.history.replaceState({}, '', '/match');
  });

  it('com erro na consulta mostra estado de erro e NENHUM produto fictício', () => {
    cenario({ isError: true, error: new Error('network falhou') });
    expect(screen.getByTestId('match-catalogo-erro')).toBeTruthy();
    expect(screen.queryByText(UM_PRODUTO_FICTICIO)).toBeNull();
  });

  it('distingue catálogo não configurado de falha de rede', () => {
    cenario({ isError: true, error: new Error('CATALOG_NOT_CONFIGURED: catálogo indisponível') });
    expect(screen.getByText('Catálogo temporariamente indisponível')).toBeTruthy();
    expect(screen.queryByText('Tentar novamente')).toBeNull();
  });

  it('com catálogo vazio mostra estado de vazio, não produto inventado', () => {
    cenario({ data: [] });
    expect(screen.getByTestId('match-catalogo-vazio')).toBeTruthy();
    expect(screen.queryByText(UM_PRODUTO_FICTICIO)).toBeNull();
  });

  it('enquanto carrega mostra skeleton, não produto inventado', () => {
    cenario({ isLoading: true });
    expect(screen.getByTestId('match-catalogo-carregando')).toBeTruthy();
    expect(screen.queryByText(UM_PRODUTO_FICTICIO)).toBeNull();
  });

  it('o catálogo fictício só aparece com ?demo=1, e aí é escolha explícita', () => {
    window.history.replaceState({}, '', '/match?demo=1');
    cenario({ data: [] });
    expect(screen.queryByTestId('match-catalogo-vazio')).toBeNull();
    expect(screen.queryByTestId('match-catalogo-erro')).toBeNull();
    expect(screen.getByText(UM_PRODUTO_FICTICIO)).toBeTruthy();
    expect(screen.getByText(/MODO DEMO — dados fictícios/)).toBeTruthy();
  });
});

describe('ProductMatchPage: compara contra o catalogo inteiro (FE-132)', () => {
  beforeEach(() => {
    cleanup();
    mocks.useProducts.mockReset();
    window.history.replaceState({}, '', '/match');
  });

  it('nao corta o catalogo em 500 produtos: produto fora dos primeiros 500 e comparavel', () => {
    // Antes: `useProducts({ limit: 500 })`. Um produto que existe no catalogo mas
    // fica depois do registro 500 simplesmente nao aparecia na comparacao, e o
    // vendedor concluia que o item nao existia.
    cenario({ data: [] });
    expect(mocks.useProducts).toHaveBeenCalledWith();
  });
});
