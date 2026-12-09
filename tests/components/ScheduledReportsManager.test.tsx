import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

const hook = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));

vi.mock('@/hooks/useScheduledReports', async () => {
  const real = await vi.importActual<typeof import('@/hooks/useScheduledReports')>('@/hooks/useScheduledReports');
  return { ...real, useScheduledReports: () => hook.value };
});

import { ScheduledReportsManager } from '@/components/reports/ScheduledReportsManager';

const sendNow = vi.fn();
const toggleActive = vi.fn();
const fetchReports = vi.fn();

const base = {
  id: 'r1',
  user_id: 'u1',
  report_type: 'sales',
  frequency: 'weekly',
  email_to: 'dono@exemplo.invalid',
  report_name: 'Relatório Semanal de Vendas',
  filters: {},
  is_active: true,
  last_sent_at: null,
  next_run_at: '2026-12-15T12:00:00.000Z',
  created_at: '2026-12-01T12:00:00.000Z',
  updated_at: '2026-12-01T12:00:00.000Z',
};

function montar(over: Record<string, unknown> = {}) {
  hook.value = {
    reports: [base],
    isLoading: false,
    loadError: false,
    sendingId: null,
    createReport: vi.fn(),
    toggleActive,
    sendNow,
    deleteReport: vi.fn(),
    fetchReports,
    FREQUENCY_LABELS: { daily: 'Diário', weekly: 'Semanal', monthly: 'Mensal' },
    REPORT_TYPE_LABELS: { sales: 'Vendas', quotes: 'Orçamentos', clients: 'Clientes', products: 'Produtos', orders: 'Pedidos' },
    ...over,
  };
  return render(<ScheduledReportsManager />);
}

beforeEach(() => vi.clearAllMocks());

describe('ScheduledReportsManager', () => {
  it('Enviar agora chama sendNow com o id da linha', () => {
    montar();
    fireEvent.click(screen.getByRole('button', { name: /Enviar agora: Relatório Semanal de Vendas/ }));
    expect(sendNow).toHaveBeenCalledWith('r1');
  });

  it('nunca enviado mostra o selo correspondente; com envio mostra a data', () => {
    const { unmount } = montar();
    expect(screen.getByText('Nunca enviado')).toBeTruthy();
    unmount();
    montar({ reports: [{ ...base, last_sent_at: '2026-12-08T15:30:00.000Z' }] });
    expect(screen.getByText(/Último envio: /)).toBeTruthy();
  });

  it('agendamento pausado desabilita o botão', () => {
    montar({ reports: [{ ...base, is_active: false }] });
    expect((screen.getByRole('button', { name: /Enviar agora/ }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('durante o envio mostra "Enviando..." e desabilita o botão', () => {
    montar({ sendingId: 'r1' });
    const botao = screen.getByRole('button', { name: /Enviar agora/ }) as HTMLButtonElement;
    expect(botao.disabled).toBe(true);
    expect(screen.getByText('Enviando...')).toBeTruthy();
  });

  it('pausa automática mostra o motivo e permite reativar', () => {
    montar({ reports: [{ ...base, is_active: false, filters: { deactivated_reason: 'email_desatualizado' } }] });
    expect(screen.getByRole('alert').textContent).toContain('Pausado: o e-mail do agendamento não confere mais com o do seu perfil');
    fireEvent.click(screen.getByRole('button', { name: 'Reativar' }));
    expect(toggleActive).toHaveBeenCalledWith('r1', true);
  });

  it('pausa manual (sem motivo) não mostra alerta', () => {
    montar({ reports: [{ ...base, is_active: false }] });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('estado de carga, vazio e erro', () => {
    const { unmount } = montar({ isLoading: true, reports: [] });
    expect(screen.queryByText('Nenhum relatório agendado')).toBeNull();
    unmount();
    const vazio = montar({ reports: [] });
    expect(screen.getByText('Nenhum relatório agendado')).toBeTruthy();
    vazio.unmount();
    montar({ loadError: true, reports: [] });
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(fetchReports).toHaveBeenCalled();
  });
});
