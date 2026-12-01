/**
 * FE-031: a série de preço da página de produto.
 *
 * Cobre o que a tela precisa distinguir: vazio (produto sem ponto gravado) é
 * diferente de falha de consulta — a primeira versão do hook devolvia [] nos
 * dois casos e o gráfico dizia "sem histórico" quando a consulta tinha falhado.
 */
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';

const mocks = vi.hoisted(() => ({
  limit: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => {
  const chain = {
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    gte: vi.fn(() => chain),
    order: vi.fn(() => chain),
    limit: mocks.limit,
  };
  return { supabase: { from: vi.fn(() => chain) } };
});

const { useProductPriceHistory } = await import('@/hooks/useProductPriceHistory');

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useProductPriceHistory', () => {
  beforeEach(() => {
    mocks.limit.mockReset();
  });

  it('não consulta sem productId', () => {
    const { result } = renderHook(() => useProductPriceHistory(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
    expect(mocks.limit).not.toHaveBeenCalled();
  });

  it('converte as linhas em pontos com data pt-BR e preço numérico', async () => {
    mocks.limit.mockResolvedValue({
      data: [
        { recorded_at: '2026-03-05T12:00:00.000Z', price: '12.5' },
        { recorded_at: '2026-03-06T12:00:00.000Z', price: 9 },
      ],
      error: null,
    });

    const { result } = renderHook(() => useProductPriceHistory('prod-1'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([
      { date: '05/03', price: 12.5 },
      { date: '06/03', price: 9 },
    ]);
  });

  it('série vazia é sucesso com lista vazia, não erro', async () => {
    mocks.limit.mockResolvedValue({ data: [], error: null });

    const { result } = renderHook(() => useProductPriceHistory('prod-2'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([]);
    expect(result.current.isError).toBe(false);
  });

  it('falha de consulta vira isError, para a tela não chamar de "sem histórico"', async () => {
    mocks.limit.mockResolvedValue({ data: null, error: { message: 'permission denied' } });

    const { result } = renderHook(() => useProductPriceHistory('prod-3'), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
  });
});
