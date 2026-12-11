import type { ReactElement } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const rpc = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: (...args: unknown[]) => rpc(...args) },
}));

vi.mock('@/hooks/useExternalVariantStock', () => ({}));
vi.mock('@/components/quotes/QuoteProductColorSelector', () => ({
  QuoteProductColorSelector: () => <div data-testid="color-selector" />,
}));

import { QuoteBuilderProductSearch } from '@/components/quotes/QuoteBuilderProductSearch';

const render = (ui: ReactElement) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return rtlRender(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
};

const produto = (id: string, name: string) => ({
  id, name, sku: name.toUpperCase(), price: 10, images: null,
});

const props = (filteredProducts: ReturnType<typeof produto>[]) => ({
  open: true,
  onOpenChange: vi.fn(),
  productSearch: 'caneca',
  setProductSearch: vi.fn(),
  filteredProducts,
  selectedProductForColor: null,
  setSelectedProductForColor: vi.fn(),
  onProductClick: vi.fn(),
  onAddWithColor: vi.fn(),
  formatCurrency: (v: number) => `R$ ${v}`,
});

describe('Sugestao de bundle no seletor de produto do orcamento', () => {
  beforeEach(() => {
    rpc.mockReset();
    rpc.mockResolvedValue({
      data: [{ product_id: 'p2', product_name: 'Caneca Ceramica', product_image_url: null, cooccurrence_count: 4, frequency_percent: 62 }],
      error: null,
    });
  });

  it('com varios resultados nao ancora bundle (evita sugerir o produto errado)', async () => {
    render(<QuoteBuilderProductSearch {...props([produto('p1', 'Caneca'), produto('p2', 'Caneca Ceramica')])} />);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('com um unico resultado consulta o RPC ancore e explica a frequencia', async () => {
    render(<QuoteBuilderProductSearch {...props([produto('p1', 'Caneca')])} />);
    expect(rpc).toHaveBeenCalledWith('get_bundle_suggestions', { _product_id: 'p1' });
    expect(await screen.findByText(/Frequentemente or/)).toBeInTheDocument();
    expect(await screen.findByText(/62%/)).toBeInTheDocument();
  });
});
