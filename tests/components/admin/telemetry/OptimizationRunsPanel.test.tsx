/**
 * O histórico de execuções da fila precisa distinguir "nenhuma rodada
 * registrada" de "a leitura falhou", e traduzir status e guardrail crus do
 * banco para quem não é dev.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  useOptimizationRuns: vi.fn(),
  refetch: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn() } }));
vi.mock('@/pages/admin/telemetry/useOptimizationRuns', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/pages/admin/telemetry/useOptimizationRuns')>();
  return { ...actual, useOptimizationRuns: mocks.useOptimizationRuns };
});

import { OptimizationRunsPanel } from '@/components/admin/telemetry/OptimizationRunsPanel';

const RUN = {
  id: 'run-1',
  queue_id: 'queue-1',
  status: 'skipped',
  notes: 'Sem executor de otimizacao: nenhuma alteracao foi aplicada.',
  guardrail_status: 'insufficient_data',
  duration_ms: 1500,
  created_at: '2026-03-10T12:00:00.000Z',
  queue_title: 'Reduzir LCP da home',
};

function estado(parcial: Record<string, unknown>) {
  mocks.useOptimizationRuns.mockReturnValue({
    runs: [],
    isLoading: false,
    error: null,
    refetch: mocks.refetch,
    ...parcial,
  });
}

describe('OptimizationRunsPanel', () => {
  beforeEach(() => vi.clearAllMocks());

  it('mostra o aviso de histórico vazio quando nenhuma rodada foi registrada', () => {
    estado({ runs: [] });
    render(<OptimizationRunsPanel />);
    expect(screen.getByText(/Nenhuma execução registrada/i)).toBeInTheDocument();
  });

  it('falha de leitura aparece como alerta com a mensagem do banco', () => {
    estado({ error: new Error('permission denied for table optimization_queue_runs') });
    render(<OptimizationRunsPanel />);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'permission denied for table optimization_queue_runs',
    );
    expect(screen.queryByText(/Nenhuma execução registrada/i)).not.toBeInTheDocument();
  });

  it('o botão de tentar de novo refaz a consulta', () => {
    estado({ error: new Error('timeout') });
    render(<OptimizationRunsPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Tentar de novo/i }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });

  it('traduz status, guardrail e duração da rodada', () => {
    estado({ runs: [RUN] });
    render(<OptimizationRunsPanel />);
    expect(screen.getByText('Reduzir LCP da home')).toBeInTheDocument();
    expect(screen.getByText('Ignorada')).toBeInTheDocument();
    expect(screen.getByText(/Dados insuficientes/)).toBeInTheDocument();
    expect(screen.getByText(/1\.5 s/)).toBeInTheDocument();
  });

  it('rodada bloqueada por regressão aparece com os dois rótulos', () => {
    estado({ runs: [{ ...RUN, status: 'blocked', guardrail_status: 'regression' }] });
    render(<OptimizationRunsPanel />);
    expect(screen.getByText('Bloqueada')).toBeInTheDocument();
    expect(screen.getByText(/Piorou \(regressão\)/)).toBeInTheDocument();
  });

  it('item já removido da fila não deixa a linha sem nome', () => {
    estado({ runs: [{ ...RUN, queue_title: null, duration_ms: null }] });
    render(<OptimizationRunsPanel />);
    expect(screen.getByText('Item removido da fila')).toBeInTheDocument();
    expect(screen.getByText(/Duração: —/)).toBeInTheDocument();
  });

  it('o botão Atualizar refaz a consulta', () => {
    estado({ runs: [RUN] });
    render(<OptimizationRunsPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Atualizar histórico de execuções/i }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });
});
