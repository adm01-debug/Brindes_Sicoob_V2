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

  it('traz a marca da Central (nome, cor e logo) que a Singular herda', async () => {
    mocks.cooperativaId = 'coop-3';
    mocks.from.mockImplementation((tabelaNome: string) => {
      if (tabelaNome === 'cooperativas') {
        return tabela({
          id: 'coop-3', nome: 'Singular Planalto', codigo: 'SING-003',
          cidade: 'Brasília', uf: 'DF', sicoob_tema_id: null, central_id: 'central-1',
        });
      }
      if (tabelaNome === 'sicoob_centrais') {
        return tabela({ id: 'central-1', name: 'Sicoob Central Planalto Central', primary_color: '#0a6b3f', logo_url: 'https://cdn/central.svg' });
      }
      return tabela(null);
    });

    const { result } = renderHook(() => useCooperativeIdentity(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.identity?.centralCor).toBe('#0a6b3f'));
    expect(result.current.identity).toMatchObject({
      centralNome: 'Sicoob Central Planalto Central',
      centralLogoUrl: 'https://cdn/central.svg',
    });
    expect(mocks.from).toHaveBeenCalledWith('sicoob_centrais');
  });

  it('não busca Central quando a Singular não está vinculada a nenhuma', async () => {
    mocks.cooperativaId = 'coop-4';
    mocks.from.mockImplementation((tabelaNome: string) => {
      if (tabelaNome === 'cooperativas') {
        return tabela({ id: 'coop-4', nome: 'Singular Solta', codigo: null, cidade: null, uf: null, sicoob_tema_id: null, central_id: null });
      }
      return tabela(null);
    });

    const { result } = renderHook(() => useCooperativeIdentity(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.identity?.nome).toBe('Singular Solta'));
    expect(result.current.identity?.centralCor).toBeNull();
    expect(mocks.from).not.toHaveBeenCalledWith('sicoob_centrais');
  });
});