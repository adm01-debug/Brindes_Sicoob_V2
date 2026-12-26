/**
 * PLA-T043 — a lista de rascunhos do simulador nao mistura unidades.
 *
 * Antes a consulta era so por `user_id`: quem atende mais de uma cooperativa via
 * o rascunho da outra na mesma lista. O teste prende a consulta montada pelo
 * hook, porque e ela que decide o que o vendedor ve.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const eq = vi.fn();
const order = vi.fn();
const limit = vi.fn();
const select = vi.fn();
const getUser = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: { getUser: () => getUser() },
    from: () => ({ select }),
  },
}));

const useAuth = vi.fn();
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => useAuth(),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

// `untypedFrom` do repo so delega para supabase.from; aqui o spy registra a cadeia.
vi.mock('@/lib/supabase-untyped', () => ({
  untypedFrom: () => ({ select }),
}));

const { useWizardDrafts } = await import('@/hooks/simulator/useWizardDrafts');

function montar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client }, children);
  return renderHook(() => useWizardDrafts(), { wrapper });
}

const UNIDADE = '11111111-1111-1111-1111-111111111111';

beforeEach(() => {
  vi.clearAllMocks();
  getUser.mockResolvedValue({ data: { user: { id: 'u-1' } } });
  // Cadeia fluente do builder do supabase-js.
  const fim = Promise.resolve({ data: [], error: null });
  select.mockReturnValue({ eq, order });
  eq.mockReturnValue({ eq, order, limit });
  order.mockReturnValue({ limit });
  limit.mockReturnValue(fim);
});

describe('useWizardDrafts — isolamento por unidade', () => {
  it('filtra pela unidade ativa da cooperativa', async () => {
    useAuth.mockReturnValue({ cooperativaId: UNIDADE });
    montar();

    await waitFor(() => expect(eq).toHaveBeenCalledWith('unit_id', UNIDADE));
    expect(eq).toHaveBeenCalledWith('user_id', 'u-1');
  });

  it('sem unidade ativa nao aplica filtro de unidade', async () => {
    useAuth.mockReturnValue({ cooperativaId: null });
    montar();

    await waitFor(() => expect(eq).toHaveBeenCalledWith('user_id', 'u-1'));
    expect(eq).not.toHaveBeenCalledWith('unit_id', expect.anything());
  });
});