import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

let resposta: { data: unknown; error: unknown };
const rpc = vi.fn(async (_nome: string) => resposta);
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (n: string) => rpc(n) } }));

import { parseEstruturaLegada, useEstruturaLegada } from '@/hooks/useEstruturaLegada';

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

const PAYLOAD = {
  gerado_em: '2026-12-09T12:00:00Z',
  modelo_atual: { centrais: 7, cooperativas: 2, postos: 3 },
  tabelas: [
    {
      tabela: 'singulares',
      substituta: 'cooperativas',
      linhas: 0,
      dependentes_fk: 0,
      dependentes_views: 0,
      vazia_sem_dependentes: true,
    },
  ],
  divergencias_total: 1,
  divergencias: [{ tabela: 'pontos_atendimento', id: 'x', nome: 'Posto Z', codigo: 'P3', situacao: 'sem_equivalente' }],
};

beforeEach(() => {
  rpc.mockClear();
  resposta = { data: PAYLOAD, error: null };
});

describe('useEstruturaLegada', () => {
  it('chama só a RPC de reconciliação (somente leitura) e devolve o resumo tipado', async () => {
    const { result } = renderHook(() => useEstruturaLegada(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('reconciliar_estrutura_legada');
    expect(result.current.data?.modelo_atual).toEqual({ centrais: 7, cooperativas: 2, postos: 3 });
    expect(result.current.data?.tabelas[0]).toMatchObject({ tabela: 'singulares', vazia_sem_dependentes: true });
    expect(result.current.data?.divergencias[0]).toMatchObject({ codigo: 'P3', situacao: 'sem_equivalente' });
  });

  it('propaga o erro do banco (ex.: acesso negado)', async () => {
    resposta = { data: null, error: new Error('acesso negado') };
    const { result } = renderHook(() => useEstruturaLegada(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect((result.current.error as Error).message).toBe('acesso negado');
  });

  it('resposta fora do formato vira erro, não número inventado', async () => {
    resposta = { data: { foo: 1 }, error: null };
    const { result } = renderHook(() => useEstruturaLegada(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect((result.current.error as Error).message).toMatch(/Resposta inesperada/);
  });
});

describe('parseEstruturaLegada', () => {
  it('normaliza campos ausentes sem lançar', () => {
    const r = parseEstruturaLegada({
      modelo_atual: {},
      tabelas: [{ tabela: 'pontos_atendimento' }],
      divergencias: [{ tabela: 'singulares', id: 'a', codigo: null }],
    });
    expect(r.modelo_atual).toEqual({ centrais: 0, cooperativas: 0, postos: 0 });
    expect(r.tabelas[0]).toMatchObject({ linhas: 0, vazia_sem_dependentes: false });
    expect(r.divergencias[0]).toMatchObject({ nome: null, codigo: null });
    expect(r.divergencias_total).toBe(0);
  });

  it('recusa null e array', () => {
    expect(() => parseEstruturaLegada(null)).toThrow();
    expect(() => parseEstruturaLegada([])).toThrow();
  });
});
