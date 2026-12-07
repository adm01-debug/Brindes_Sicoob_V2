/**
 * SIC-005: a identidade da cooperativa precisa chegar na interface.
 *
 * Antes desta correção nada lia `profiles.cooperativa_id` na camada visual e
 * toda cooperativa via a mesma marca do portal. O hook e a única ponte entre o
 * cadastro (`cooperativas`) e a tela, então o contrato testado aqui é:
 * sem vínculo não busca nada, com vínculo devolve nome/código/localidade e
 * resolve o rótulo do tema de catálogo.
 */
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ from: vi.fn(), cooperativaId: null as string | null }));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ cooperativaId: mocks.cooperativaId }) }));

import { useCooperativeIdentity } from '@/hooks/sicoob/useCooperativeIdentity';

function createWrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

function tabela(linha: unknown) {
  const chain = {
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    maybeSingle: vi.fn(async () => ({ data: linha, error: null })),
  };
  return chain;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.cooperativaId = null;
});

describe('useCooperativeIdentity', () => {
  it('não consulta nada quando o usuário não tem cooperativa', () => {
    const { result } = renderHook(() => useCooperativeIdentity(), { wrapper: createWrapper() });

    expect(result.current.identity).toBeNull();
    expect(result.current.isLoading).toBe(false);
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('devolve nome, código e localidade da cooperativa do usuário', async () => {
    mocks.cooperativaId = 'coop-1';
    mocks.from.mockImplementation((tabelaNome: string) => {
      if (tabelaNome === 'cooperativas') {
        return tabela({ id: 'coop-1', nome: 'Singular Centro', codigo: 'SING-001', cidade: 'Belo Horizonte', uf: 'MG', sicoob_tema_id: null });
      }
      return tabela(null);
    });

    const { result } = renderHook(() => useCooperativeIdentity(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.identity).not.toBeNull());
    expect(result.current.identity).toMatchObject({
      nome: 'Singular Centro',
      codigo: 'SING-001',
      cidade: 'Belo Horizonte',
      uf: 'MG',
      temaNome: null,
    });
    expect(mocks.from).toHaveBeenCalledWith('cooperativas');
  });

  it('resolve o rótulo do tema de catálogo quando a cooperativa tem um', async () => {
    mocks.cooperativaId = 'coop-2';
    mocks.from.mockImplementation((tabelaNome: string) => {
      if (tabelaNome === 'cooperativas') {
        return tabela({ id: 'coop-2', nome: 'Singular Sul', codigo: null, cidade: 'Porto Alegre', uf: 'RS', sicoob_tema_id: 'tema-1' });
      }
      return tabela({ name: 'Tradição Gaúcha' });
    });

    const { result } = renderHook(() => useCooperativeIdentity(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.identity?.temaNome).toBe('Tradição Gaúcha'));
    expect(result.current.identity?.codigo).toBeNull();
  });
});