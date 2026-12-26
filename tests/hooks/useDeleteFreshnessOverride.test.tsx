/**
 * A RLS recusa o DELETE de override sem devolver erro: zero linhas afetadas não
 * pode virar "validade restaurada".
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const db = vi.hoisted(() => ({ rows: [] as { product_id: string }[] }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      delete: () => ({ eq: () => ({ select: () => Promise.resolve({ data: db.rows, error: null }) }) }),
    }),
  },
}));

import { useDeleteFreshnessOverride } from '@/hooks/useProductFreshnessOverride';

function run() {
  const client = new QueryClient();
  const { result } = renderHook(() => useDeleteFreshnessOverride(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  result.current.mutate('p-1');
  return result;
}

describe('useDeleteFreshnessOverride', () => {
  beforeEach(() => vi.clearAllMocks());

  it('confirma quando a linha foi apagada', async () => {
    db.rows = [{ product_id: 'p-1' }];
    const result = run();
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(toast.success).toHaveBeenCalledTimes(1);
  });

  it('avisa falta de permissão quando nada foi apagado', async () => {
    db.rows = [];
    const result = run();
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('não tem permissão'));
  });
});
