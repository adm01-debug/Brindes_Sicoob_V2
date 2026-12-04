/**
 * Catraca: o ciclo de vida do kit precisa refletir o uso real.
 *
 * Origem: item FE-110 de `docs/execucao/lacunas-funcionalidades-2026-10-11`.
 * Gerar link de apresentacao promovia o kit para "shared"; sem isso ele ficava
 * eternamente em "ready" (o status "shared" existia so na lista canonica).
 * Kit arquivado nunca volta para "shared": o filtro por status cuida disso.
 */
import { createElement, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  insertTerminal: vi.fn(),
  update: vi.fn(),
  updateTerminal: vi.fn(),
}));

function cadeiaEncadeavel(terminal: ReturnType<typeof vi.fn>) {
  const no: Record<string, unknown> = {};
  no.eq = vi.fn(() => no);
  no.select = vi.fn(() => no);
  no.single = terminal;
  no.insert = mocks.insertTerminal;
  return no;
}

mocks.update.mockImplementation(() => cadeiaEncadeavel(mocks.updateTerminal));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(() => ({
      insert: vi.fn(() => cadeiaEncadeavel(mocks.insertTerminal)),
      update: mocks.update,
    })),
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'vendedor-1' } }),
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { useKitShare } from '@/hooks/useKitShare';

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return createElement(QueryClientProvider, { client: qc }, children);
}

describe('useKitShare', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.insertTerminal.mockResolvedValue({
      data: { token: 'tok-123' },
      error: null,
    });
    mocks.updateTerminal.mockResolvedValue({ error: null });
  });

  it('promove o kit de ready para shared depois de gerar o link', async () => {
    const { result } = renderHook(() => useKitShare(), { wrapper });

    let link: string | null = null;
    await act(async () => {
      link = await result.current.generateShareLink('kit-1', 'Cliente', 'c@exemplo.com');
    });

    expect(link).toBe(`${window.location.origin}/kit/tok-123`);
    expect(mocks.update).toHaveBeenCalledWith({ status: 'shared' });
  });

  it('nao derruba o link quando a promocao de status falha', async () => {
    mocks.updateTerminal.mockResolvedValue({ error: { message: 'rls' } });
    const { result } = renderHook(() => useKitShare(), { wrapper });

    let link: string | null = null;
    await act(async () => {
      link = await result.current.generateShareLink('kit-1');
    });

    expect(link).toBe(`${window.location.origin}/kit/tok-123`);
  });
});
