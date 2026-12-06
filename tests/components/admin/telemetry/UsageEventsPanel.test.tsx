/**
 * O painel de uso do produto precisa distinguir "nenhum evento registrado" de
 * "a leitura falhou", rotular os eventos em português e contar por ação.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  useUsageEvents: vi.fn(),
  refetch: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: vi.fn(), auth: { getUser: vi.fn() } },
}));
vi.mock('@/pages/admin/telemetry/useUsageEvents', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/pages/admin/telemetry/useUsageEvents')>();
  return { ...actual, useUsageEvents: mocks.useUsageEvents };
});

import { UsageEventsPanel } from '@/components/admin/telemetry/UsageEventsPanel';
import { contarPorEvento } from '@/pages/admin/telemetry/useUsageEvents';

const EVENTO = {
  id: 'ev-1',
  event_name: 'orcamento_criado',
  page_path: '/carrinho',
  created_at: '2026-12-01T12:00:00.000Z',
};

function estado(parcial: Record<string, unknown>) {
  mocks.useUsageEvents.mockReturnValue({
    eventos: [],
    contagens: [],
    isLoading: false,
    error: null,
    refetch: mocks.refetch,
    dias: 7,
    truncado: false,
    ...parcial,
  });
}

describe('UsageEventsPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('mostra a falha de leitura como alerta, não como lista vazia', () => {
    estado({ error: new Error('permission denied for table telemetry_logs') });

    render(<UsageEventsPanel />);

    const alerta = screen.getByRole('alert');
    expect(alerta.textContent).toContain('permission denied for table telemetry_logs');
    expect(alerta.textContent).toContain('Isto não é uma lista vazia');
    expect(screen.queryByText(/Nenhum evento de uso/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });

  it('diz que nada foi registrado quando a consulta volta vazia', () => {
    estado({ eventos: [] });

    render(<UsageEventsPanel />);

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText(/Nenhum evento de uso nos últimos 7 dias/)).toBeTruthy();
  });

  it('avisa quando carrega', () => {
    estado({ isLoading: true });

    render(<UsageEventsPanel />);

    expect(screen.getByText(/Carregando eventos de uso/)).toBeTruthy();
  });

  it('lista a ação em português, a tela e a contagem', () => {
    estado({
      eventos: [EVENTO],
      contagens: [{ event_name: 'orcamento_criado', total: 3 }],
    });

    render(<UsageEventsPanel />);

    expect(screen.getAllByText('Orçamento criado').length).toBeGreaterThan(0);
    expect(screen.getByText('/carrinho')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
  });

  it('avisa que a amostra foi truncada quando o teto de linhas é atingido', () => {
    estado({ eventos: [EVENTO], contagens: [], truncado: true });

    render(<UsageEventsPanel />);

    expect(screen.getByText(/Amostra limitada/)).toBeTruthy();
  });

  it('atualiza a leitura pelo botão do cabeçalho', () => {
    estado({ eventos: [EVENTO] });

    render(<UsageEventsPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Atualizar eventos de uso' }));

    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });
});

describe('contarPorEvento', () => {
  it('agrupa por nome do evento e ordena do mais frequente para o menos', () => {
    const contagens = contarPorEvento([
      { ...EVENTO, id: '1', event_name: 'recompra_iniciada' },
      { ...EVENTO, id: '2', event_name: 'orcamento_criado' },
      { ...EVENTO, id: '3', event_name: 'orcamento_criado' },
    ]);

    expect(contagens).toEqual([
      { event_name: 'orcamento_criado', total: 2 },
      { event_name: 'recompra_iniciada', total: 1 },
    ]);
  });
});
