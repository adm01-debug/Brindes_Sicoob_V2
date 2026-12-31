/**
 * O card "Bloqueios de QA" precisa distinguir carregando, falha de leitura,
 * nenhuma verificação e resultado com/sem bloqueios, e disparar o monitor pelo botão.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  useQaBlockMonitor: vi.fn(),
  refetch: vi.fn(),
  mutate: vi.fn(),
  toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() },
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn() } }));
vi.mock('sonner', () => ({ toast: mocks.toast }));
vi.mock('@/pages/admin/telemetry/useQaBlockMonitor', () => ({
  useQaBlockMonitor: mocks.useQaBlockMonitor,
}));

import { QaBlockMonitorCard } from '@/components/admin/telemetry/QaBlockMonitorCard';

const RUN_LIMPO = {
  id: 'r1',
  ran_at: '2026-12-09T12:00:00.000Z',
  trigger: 'manual',
  blocks: [],
  blocks_count: 0,
};
const RUN_BLOQUEADO = {
  id: 'r2',
  ran_at: '2026-12-09T12:05:00.000Z',
  trigger: 'cron',
  blocks: [
    { type: 'ERROR_SPIKE', count: 12, message: '12 erros de consulta nos últimos 5 min (limite 10)' },
  ],
  blocks_count: 1,
};

function estado(historico: Record<string, unknown>, verificar: Record<string, unknown> = {}) {
  mocks.useQaBlockMonitor.mockReturnValue({
    historico: { data: undefined, isLoading: false, error: null, refetch: mocks.refetch, ...historico },
    verificar: { isPending: false, mutate: mocks.mutate, ...verificar },
  });
}

describe('QaBlockMonitorCard', () => {
  beforeEach(() => vi.clearAllMocks());

  it('mostra skeleton enquanto carrega', () => {
    estado({ isLoading: true });
    render(<QaBlockMonitorCard />);
    expect(screen.getByLabelText('Carregando verificações')).toBeInTheDocument();
  });

  it('falha de leitura aparece como alerta e permite tentar de novo', () => {
    estado({ error: new Error('permission denied for table qa_block_monitor_runs') });
    render(<QaBlockMonitorCard />);
    expect(screen.getByRole('alert')).toHaveTextContent('permission denied for table qa_block_monitor_runs');
    fireEvent.click(screen.getByRole('button', { name: /Tentar de novo/i }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });

  it('sem histórico mostra o estado vazio', () => {
    estado({ data: [] });
    render(<QaBlockMonitorCard />);
    expect(screen.getByText(/Nenhuma verificação registrada/i)).toBeInTheDocument();
  });

  it('última verificação limpa mostra "Sem bloqueios"', () => {
    estado({ data: [RUN_LIMPO] });
    render(<QaBlockMonitorCard />);
    expect(screen.getAllByText('Sem bloqueios').length).toBeGreaterThan(0);
  });

  it('última verificação com bloco lista o tipo e a mensagem', () => {
    estado({ data: [RUN_BLOQUEADO, RUN_LIMPO] });
    render(<QaBlockMonitorCard />);
    expect(screen.getAllByText('Pico de erros').length).toBeGreaterThan(0);
    expect(screen.getByText(/12 erros de consulta/)).toBeInTheDocument();
    expect(screen.getAllByText(/Automática/).length).toBeGreaterThan(0);
  });

  it('o botão Verificar agora dispara a verificação', () => {
    estado({ data: [] });
    render(<QaBlockMonitorCard />);
    fireEvent.click(screen.getByRole('button', { name: /Verificar agora/i }));
    expect(mocks.mutate).toHaveBeenCalledTimes(1);
  });

  it('o botão fica desabilitado enquanto a verificação roda', () => {
    estado({ data: [] }, { isPending: true });
    render(<QaBlockMonitorCard />);
    expect(screen.getByRole('button', { name: /Verificando/i })).toBeDisabled();
  });

  it('resultado do disparo vira toast conforme os blocos', () => {
    estado({ data: [] });
    mocks.mutate.mockImplementation((_v, opts) => opts.onSuccess({ blocks: [] }));
    render(<QaBlockMonitorCard />);
    fireEvent.click(screen.getByRole('button', { name: /Verificar agora/i }));
    expect(mocks.toast.success).toHaveBeenCalled();

    // Erro do PostgREST: objeto simples com `message`/`code`.
    mocks.mutate.mockImplementation((_v, opts) => opts.onError({ message: 'monitor_failed' }));
    fireEvent.click(screen.getByRole('button', { name: /Verificar agora/i }));
    expect(mocks.toast.error).toHaveBeenCalledWith(expect.stringContaining('monitor_failed'));

    mocks.mutate.mockImplementation((_v, opts) => opts.onError({ code: '42501', message: 'x' }));
    fireEvent.click(screen.getByRole('button', { name: /Verificar agora/i }));
    expect(mocks.toast.error).toHaveBeenCalledWith('Apenas o papel dev pode disparar a verificação.');

    // Front publicado antes da migration: a RPC ainda não existe.
    mocks.mutate.mockImplementation((_v, opts) => opts.onError({ code: 'PGRST202', message: 'x' }));
    fireEvent.click(screen.getByRole('button', { name: /Verificar agora/i }));
    expect(mocks.toast.error).toHaveBeenCalledWith('O monitor de erros ainda não foi ativado no banco.');
  });
});
