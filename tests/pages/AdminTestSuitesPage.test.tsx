import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';

const useRuns = vi.fn();
const refetch = vi.fn();

vi.mock('@/hooks/useTestSuiteRuns', async () => {
  const real = await vi.importActual<typeof import('@/hooks/useTestSuiteRuns')>('@/hooks/useTestSuiteRuns');
  return { ...real, useTestSuiteRuns: (...a: unknown[]) => useRuns(...a) };
});

import AdminTestSuitesPage from '@/pages/admin/AdminTestSuitesPage';

const estado = (parcial: Record<string, unknown>) => ({
  data: undefined,
  isLoading: false,
  isError: false,
  error: null,
  isFetching: false,
  refetch,
  ...parcial,
});

function renderPage() {
  return render(
    <HelmetProvider>
      <MemoryRouter>
        <AdminTestSuitesPage />
      </MemoryRouter>
    </HelmetProvider>,
  );
}

beforeEach(() => {
  useRuns.mockReset();
  refetch.mockReset();
});

describe('AdminTestSuitesPage', () => {
  it('mostra o carregamento', () => {
    useRuns.mockReturnValue(estado({ isLoading: true }));
    renderPage();
    expect(screen.getByRole('status', { name: 'Carregando execuções' })).toBeInTheDocument();
  });

  it('mostra o erro e permite tentar de novo', () => {
    useRuns.mockReturnValue(estado({ isError: true, error: new Error('permission denied') }));
    renderPage();
    expect(screen.getByText('Não foi possível carregar as execuções')).toBeInTheDocument();
    expect(screen.getByText('permission denied')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('mostra o estado vazio com o comando para gravar a primeira execução', () => {
    useRuns.mockReturnValue(estado({ data: { runs: [], totalCount: 0, totalPages: 1 } }));
    renderPage();
    expect(screen.getByText(/Nenhuma execução registrada/)).toBeInTheDocument();
    expect(screen.getByText('LOAD_TEST_RECORD=1')).toBeInTheDocument();
  });

  it('lista execuções com veredito, p95, taxa de erro e commit, e abre o detalhe', () => {
    useRuns.mockReturnValue(
      estado({
        data: {
          totalCount: 2,
          totalPages: 1,
          runs: [
            {
              id: 'a',
              test_type: 'load-test',
              executed_at: '2026-12-09T12:00:00Z',
              results: { passed: false, p95_ms: 1500, error_rate: 3.2, success: 10 },
              metadata: { git_sha: 'abcdef1234567' },
            },
            {
              id: 'b',
              test_type: 'fuzzing',
              executed_at: '2026-12-08T12:00:00Z',
              results: { total: 5 },
              metadata: null,
            },
          ],
        },
      }),
    );
    renderPage();
    expect(screen.getByText('Teste de carga')).toBeInTheDocument();
    expect(screen.getByText('Reprovado')).toBeInTheDocument();
    expect(screen.getByText('1500 ms')).toBeInTheDocument();
    expect(screen.getByText('3.2%')).toBeInTheDocument();
    expect(screen.getByText('abcdef1')).toBeInTheDocument();
    expect(screen.getByText('Sem veredito')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'Detalhes' })[0]);
    expect(screen.getByText(/"p95_ms": 1500/)).toBeInTheDocument();
  });

  it('consulta a primeira página, sem filtro, ao abrir', () => {
    useRuns.mockReturnValue(estado({ data: { runs: [], totalCount: 0, totalPages: 1 } }));
    renderPage();
    expect(useRuns).toHaveBeenLastCalledWith({ page: 1, pageSize: 25, testType: null, period: 'all' });
  });
});
