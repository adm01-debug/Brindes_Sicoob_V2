/**
 * VAR-159 — seletor de empresa nao pode zerar quando o crm-db-bridge cai.
 *
 * Antes: a query estourava, `data` vinha `undefined` e o dropdown mostrava
 * "Nenhuma empresa encontrada" — o vendedor ficava sem montar orcamento.
 * Agora: cai no ultimo diretorio salvo, com aviso visivel (`crm-selector-offline`).
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const { mockFetchDirectory } = vi.hoisted(() => ({ mockFetchDirectory: vi.fn() }));

vi.mock('@/lib/crm-db', () => ({
  fetchQuoteDirectoryCompanies: mockFetchDirectory,
  selectCrm: vi.fn(),
  selectCrmPage: vi.fn(),
  selectCrmById: vi.fn(),
  searchCrm: vi.fn(),
}));

import {
  useCrmCompanySelector,
  CRM_SELECTOR_CACHE_KEY,
  readSelectorCache,
} from '@/hooks/useCrmCompanies';

const DIRETORIO = [
  {
    id: 'co-1',
    name: 'Sicoob Central',
    razao_social: 'Sicoob Central SCCL',
    nome_fantasia: null,
    ramo_atividade: 'Cooperativa',
    cnpj: '11222333000181',
    logo_url: null,
  },
];

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  mockFetchDirectory.mockReset();
  localStorage.clear();
});

afterEach(() => {
  localStorage.clear();
});

describe('useCrmCompanySelector — CRM fora do ar (VAR-159)', () => {
  it('guarda o diretorio que veio do CRM', async () => {
    mockFetchDirectory.mockResolvedValue(DIRETORIO);
    const { result } = renderHook(() => useCrmCompanySelector(), { wrapper });

    await waitFor(() => expect(result.current.data).toHaveLength(1));
    expect(result.current.isOfflineFallback).toBe(false);
    expect(readSelectorCache()).toEqual([
      {
        id: 'co-1',
        name: 'Sicoob Central',
        razao_social: 'Sicoob Central SCCL',
        nome_fantasia: null,
        ramo: 'Cooperativa',
        nicho: null,
        primary_color_name: null,
        primary_color_hex: null,
        logo_url: null,
        cnpj: '11222333000181',
      },
    ]);
  });

  it('cai para o diretorio salvo quando o bridge responde 503', async () => {
    localStorage.setItem(
      CRM_SELECTOR_CACHE_KEY,
      JSON.stringify([{ id: 'co-1', name: 'Sicoob Central', cnpj: '11222333000181' }]),
    );
    mockFetchDirectory.mockRejectedValue(new Error('CRM DB error: CRM unreachable'));

    const { result } = renderHook(() => useCrmCompanySelector(), { wrapper });

    await waitFor(() => expect(result.current.isOfflineFallback).toBe(true));
    expect(result.current.data.map((c) => c.id)).toEqual(['co-1']);
    // Com lista local o dropdown nao pode pintar estado de erro.
    expect(result.current.isError).toBe(false);
  });

  it('sem cache continua expondo o erro, sem lista falsa', async () => {
    mockFetchDirectory.mockRejectedValue(new Error('CRM DB error: CRM unreachable'));

    const { result } = renderHook(() => useCrmCompanySelector(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toEqual([]);
    expect(result.current.isOfflineFallback).toBe(false);
  });

  it('descarta cache corrompido em vez de quebrar o seletor', async () => {
    localStorage.setItem(CRM_SELECTOR_CACHE_KEY, '{nao-e-json');
    mockFetchDirectory.mockRejectedValue(new Error('CRM DB error: down'));

    const { result } = renderHook(() => useCrmCompanySelector(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toEqual([]);
  });
});