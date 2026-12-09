import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const calls: Array<[string, unknown[]]> = [];
let resposta: { data: unknown; error: unknown; count: number | null };

const builder: Record<string, unknown> = {};
for (const metodo of ['select', 'order', 'range', 'eq', 'gte']) {
  builder[metodo] = (...args: unknown[]) => {
    calls.push([metodo, args]);
    return builder;
  };
}
builder.then = (resolve: (v: unknown) => unknown) => resolve(resposta);

const from = vi.fn((_tabela: string) => builder);
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: (t: string) => from(t) } }));

import { summarizeTestSuiteRun, useTestSuiteRuns } from '@/hooks/useTestSuiteRuns';

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  calls.length = 0;
  from.mockClear();
  resposta = { data: [], error: null, count: 0 };
});

describe('useTestSuiteRuns', () => {
  it('lê test_suites_runs paginado, da execução mais recente para a mais antiga', async () => {
    resposta = { data: [{ id: '1', test_type: 'load-test', results: {}, metadata: null, executed_at: 'x' }], error: null, count: 60 };
    const { result } = renderHook(() => useTestSuiteRuns({ page: 2, pageSize: 25 }), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(from).toHaveBeenCalledWith('test_suites_runs');
    expect(calls).toContainEqual(['order', ['executed_at', { ascending: false }]]);
    expect(calls).toContainEqual(['range', [25, 49]]);
    expect(calls.some(([m]) => m === 'eq' || m === 'gte')).toBe(false);
    expect(result.current.data).toMatchObject({ totalCount: 60, totalPages: 3 });
    expect(result.current.data?.runs).toHaveLength(1);
  });

  it('aplica filtro de tipo e de período', async () => {
    const { result } = renderHook(() => useTestSuiteRuns({ testType: 'fuzzing', period: '7d' }), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(calls).toContainEqual(['eq', ['test_type', 'fuzzing']]);
    const gte = calls.find(([m]) => m === 'gte');
    expect(gte?.[1][0]).toBe('executed_at');
    const desde = new Date(gte?.[1][1] as string).getTime();
    expect(Date.now() - desde).toBeGreaterThan(6.9 * 24 * 3600 * 1000);
    expect(Date.now() - desde).toBeLessThan(7.1 * 24 * 3600 * 1000);
  });

  it('propaga o erro do banco', async () => {
    resposta = { data: null, error: new Error('permission denied'), count: null };
    const { result } = renderHook(() => useTestSuiteRuns(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect((result.current.error as Error).message).toBe('permission denied');
  });

  it('lista vazia devolve uma página e zero execuções', async () => {
    const { result } = renderHook(() => useTestSuiteRuns(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({ runs: [], totalCount: 0, totalPages: 1 });
  });
});

describe('summarizeTestSuiteRun', () => {
  it('extrai veredito, p95, taxa de erro e commit do teste de carga', () => {
    expect(
      summarizeTestSuiteRun({
        results: { passed: false, p95_ms: 1200, error_rate: 2.5 },
        metadata: { git_sha: 'abcdef1234' },
      }),
    ).toEqual({ passed: false, p95Ms: 1200, errorRate: 2.5, gitSha: 'abcdef1234' });
  });

  it('tipos sem esses campos voltam nulos', () => {
    expect(summarizeTestSuiteRun({ results: { total: 3 }, metadata: null })).toEqual({
      passed: null,
      p95Ms: null,
      errorRate: null,
      gitSha: null,
    });
    expect(summarizeTestSuiteRun({ results: [1], metadata: null }).passed).toBeNull();
  });
});
