import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const fromMock = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...args: unknown[]) => fromMock(...args) },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'user-1' } }),
}));

import { useProductRecommendations } from '@/hooks/useProductRecommendations';

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

/** Encadeamento mínimo do PostgREST: select → eq → in → neq, resolve como Promise. */
function builder(result: { data: unknown; error: unknown }) {
  const chain: Record<string, unknown> = {};
  const resolved = Promise.resolve(result);
  chain.select = () => chain;
  chain.eq = () => chain;
  chain.in = () => chain;
  chain.neq = () => resolved;
  chain.then = resolved.then.bind(resolved);
  return chain;
}

beforeEach(() => {
  fromMock.mockReset();
});

describe('useProductRecommendations — comprados juntos', () => {
  it('não consulta nada quando o produto não tem SKU', () => {
    const { result } = renderHook(() => useProductRecommendations('p1', undefined), { wrapper });
    expect(result.current.frequentlyBoughtTogether.fetchStatus).toBe('idle');
    expect(result.current.frequentlyBoughtTogether.data).toBeUndefined();
    expect(fromMock).not.toHaveBeenCalledWith('order_items');
  });

  it('conta produtos que saíram no mesmo pedido e ordena do mais frequente', async () => {
    let call = 0;
    fromMock.mockImplementation(() => {
      call += 1;
      if (call === 1) return builder({ data: [{ order_id: 'o1' }, { order_id: 'o2' }], error: null });
      return builder({
        data: [
          { product_id: 'p2', product_sku: 'SKU-B', product_name: 'Caneca', product_image_url: null, unit_price: 20 },
          { product_id: 'p2', product_sku: 'SKU-B', product_name: 'Caneca', product_image_url: null, unit_price: 20 },
          { product_id: 'p3', product_sku: 'SKU-C', product_name: 'Caneta', product_image_url: null, unit_price: 5 },
        ],
        error: null,
      });
    });

    const { result } = renderHook(() => useProductRecommendations('p1', 'SKU-A'), { wrapper });


    await waitFor(() => expect(result.current.frequentlyBoughtTogether.isSuccess).toBe(true));
    const items = result.current.frequentlyBoughtTogether.data ?? [];
    expect(items.map((item) => item.productSku)).toEqual(['SKU-B', 'SKU-C']);
    expect(items[0].timesOrderedTogether).toBe(2);
  });

  it('devolve lista vazia quando o produto nunca foi pedido', async () => {
    fromMock.mockImplementation(() => builder({ data: [], error: null }));

    const { result } = renderHook(() => useProductRecommendations('p1', 'SKU-Z'), { wrapper });

    await waitFor(() => expect(result.current.frequentlyBoughtTogether.isSuccess).toBe(true));
    expect(result.current.frequentlyBoughtTogether.data).toEqual([]);
  });
});