import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  useQuery: vi.fn(),
  rpc: vi.fn(),
  peers: vi.fn(),
  isDemoClient: vi.fn(),
  externalDb: vi.fn(),
  options: null as null | Record<string, unknown>,
}));

vi.mock('@tanstack/react-query', () => ({ useQuery: mocks.useQuery }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mocks.rpc } }));
vi.mock('@/lib/external-db', () => ({ invokeExternalDb: mocks.externalDb }));
vi.mock('@/lib/crm-db', () => ({ fetchIndustryPeerIds: mocks.peers }));
vi.mock('@/lib/bi/demoClient', () => ({ isDemoClient: mocks.isDemoClient }));

import { deriveCategory, useIndustryTrends } from '@/hooks/bi/useIndustryTrends';

describe('useIndustryTrends — integridade da amostra real', () => {
  beforeEach(() => {
    mocks.options = null;
    mocks.isDemoClient.mockReset().mockReturnValue(false);
    mocks.peers.mockReset().mockResolvedValue(['empresa-1']);
    mocks.rpc.mockReset();
    mocks.useQuery.mockReset().mockImplementation((options: Record<string, unknown>) => {
      mocks.options = options;
      return { data: undefined, isLoading: false, isError: false };
    });
  });

  it('rejeita falhas de CRM e RPC em vez de classificá-las como amostra vazia', async () => {
    renderHook(() => useIndustryTrends('Cooperativa', 'cliente-real'));
    const queryFn = mocks.options?.queryFn as (() => Promise<unknown>) | undefined;

    mocks.peers.mockRejectedValueOnce(new Error('CRM indisponível'));
    await expect(queryFn?.()).rejects.toThrow('CRM indisponível');

    // Amostra setorial exige o mínimo de empresas do ramo antes de consultar a RPC.
    mocks.peers.mockResolvedValueOnce(['empresa-1', 'empresa-2', 'empresa-3']);
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { message: 'RPC indisponível' } });
    await expect(queryFn?.()).rejects.toMatchObject({ message: 'RPC indisponível' });
  });

  it('preserva mercado legitimamente vazio sem consultar a RPC', async () => {
    mocks.peers.mockResolvedValueOnce([]);
    renderHook(() => useIndustryTrends('Cooperativa', 'cliente-real'));
    const queryFn = mocks.options?.queryFn as (() => Promise<unknown>) | undefined;

    await expect(queryFn?.()).resolves.toEqual({
      isMock: false,
      companiesInRamo: 0,
      dataStatus: 'insufficient',
      trends: [],
    });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  describe('categoria do ranking', () => {
    const produto = {
      product_id: 'p-1', product_name: 'Caneca Inox', product_image_url: null,
      total_quantity: 10, unique_clients: 5, avg_unit_price: 20,
    };
    const buscar = async () => {
      mocks.peers.mockResolvedValue(['empresa-1', 'empresa-2', 'empresa-3']);
      mocks.rpc.mockResolvedValue({ data: [produto], error: null });
      renderHook(() => useIndustryTrends('Cooperativa', 'cliente-real'));
      const queryFn = mocks.options?.queryFn as () => Promise<{ trends: Array<{ category: string }> }>;
      return (await queryFn()).trends[0]?.category;
    };

    it('usa a categoria real do catálogo', async () => {
      mocks.externalDb.mockImplementation(({ table }: { table: string }) => Promise.resolve({
        records: table === 'products'
          ? [{ id: 'p-1', category_id: 'c-1', main_category_id: null }]
          : [{ id: 'c-1', name: 'casa e cozinha' }],
      }));
      expect(await buscar()).toBe('Casa e cozinha');
    });

    it('com o catálogo fora do ar mantém o ranking pela heurística do nome', async () => {
      mocks.externalDb.mockRejectedValue(new Error('catálogo fora do ar'));
      expect(await buscar()).toBe(deriveCategory('Caneca Inox'));
    });
  });

  it('separa a chave de cache da demonstração da chave operacional', () => {
    renderHook(() => useIndustryTrends('Cooperativa', 'cliente-real'));
    const realKey = mocks.options?.queryKey;
    mocks.isDemoClient.mockReturnValue(true);
    renderHook(() => useIndustryTrends('Cooperativa', 'cliente-demo'));
    const demoKey = mocks.options?.queryKey;

    expect(realKey).not.toEqual(demoKey);
  });
});
