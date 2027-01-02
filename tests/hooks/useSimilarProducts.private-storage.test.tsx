import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { invokeExternalDb } from '@/lib/external-db/bridge';
import { useSimilarProducts } from '@/hooks/useSimilarProducts';

// E408: paleta neutra neste arquivo; a regra é testada em tests/hooks/sicoob.
vi.mock('@/lib/external-db/color-cadastro', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/external-db/color-cadastro')>()),
  fetchCadastroDeCores: async () => new Map(),
  fetchProdutosForaDaPaleta: async () => new Set<string>(),
  somenteNaPaleta: async <T,>(itens: T[]) => itens,
}));

vi.mock('@/lib/external-db/bridge', () => ({
  invokeExternalDb: vi.fn(),
}));

vi.mock('@/lib/private-storage', () => ({
  resolvePrivateStorageUrlSafe: vi.fn(async (value: string | null | undefined) =>
    typeof value === 'string' ? value.replace('supabase-storage://', 'https://assinada/') : null),
}));

function createWrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

describe('produtos semelhantes pela tag real', () => {
  beforeEach(() => vi.clearAllMocks());

  const produto = { id: 'p1', supplier: { id: 'f1' }, category_id: 'c1' } as never;

  it('casa produto pela tag em comum sem relacionamento direto', async () => {
    vi.mocked(invokeExternalDb).mockImplementation(async ({ table, filters }) => {
      if (table === 'product_relationships' || table === 'product_group_members') return { records: [], count: 0 };
      if (table === 'product_tags') {
        const porProduto = (filters as { product_id?: string }).product_id;
        if (porProduto === 'p1') return { records: [{ tag_id: 't-dia-das-maes' }], count: 1 };
        if (porProduto === 'p9') return { records: [{ tag_id: 't-dia-das-maes' }], count: 1 };
        return { records: [{ product_id: 'p9' }, { product_id: 'p8' }], count: 2 };
      }
      if (table === 'tags') return { records: [{ id: 't-dia-das-maes', name: 'Dia das Mães' }], count: 1 };
      if (table === 'products') {
        return { records: [
          { id: 'p9', name: 'Caneca', sku: 'S9', sale_price: 30, primary_image_url: '/c.png', supplier_id: 'f1', stock_quantity: 2, brand: 'X', category_id: 'c1' },
          { id: 'p8', name: 'Sem tag', sku: 'S8', sale_price: 20, primary_image_url: '/d.png', supplier_id: 'f1', stock_quantity: 1, brand: 'X', category_id: 'c1' },
        ], count: 2 };
      }
      return { records: [], count: 0 };
    });

    const { result } = renderHook(() => useSimilarProducts(produto), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data?.map((item) => item.id)).toEqual(['p9']);
    expect(result.current.data?.[0].tags).toEqual(['Dia das Mães']);
  });

  it('nao recomenda por tag quando o produto nao tem tag', async () => {
    vi.mocked(invokeExternalDb).mockImplementation(async ({ table }) => {
      if (table === 'product_relationships' || table === 'product_group_members') return { records: [], count: 0 };
      if (table === 'product_tags') return { records: [], count: 0 };
      return { records: [], count: 0 };
    });

    const { result } = renderHook(() => useSimilarProducts(produto), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(invokeExternalDb).not.toHaveBeenCalledWith(expect.objectContaining({ table: 'tags' }));
    expect(result.current.data).toEqual([]);
  });
});

describe('produtos semelhantes com storage privado', () => {
  beforeEach(() => vi.clearAllMocks());

  it('assina a referencia privada antes de entregar o card', async () => {
    vi.mocked(invokeExternalDb).mockImplementation(async ({ table }) => {
      if (table === 'product_relationships') {
        return { records: [{ related_product_id: 'produto-2' }], count: 1 };
      }
      if (table === 'products') {
        return {
          records: [{
            id: 'produto-2',
            name: 'Caneca',
            sku: 'SKU-2',
            sale_price: 25,
            primary_image_url: 'supabase-storage://personalization-images/caneca.png',
            supplier_id: 'f1',
            stock_quantity: 10,
            brand: 'Marca',
            category_id: 'cat-1',
          }],
          count: 1,
        };
      }
      return { records: [], count: 0 };
    });

    const product = { id: 'produto-1', category_id: 'cat-1', supplier: { id: 'f1' } };
    const { result } = renderHook(
      () => useSimilarProducts(product as never),
      { wrapper: createWrapper() },
    );

    await waitFor(() => expect(result.current.data?.length).toBe(1));
    expect(result.current.data?.[0].image_url).toBe('https://assinada/personalization-images/caneca.png');
  });
});