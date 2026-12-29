/**
 * Tarefa 223 (#207): o histórico de alçadas existia só numa página órfã. A tela
 * viva do gestor precisa mostrar as decisões já tomadas com o valor e o LIMITE
 * NA ÉPOCA — o limite de hoje não explica uma aprovação de ontem.
 */
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../components/render-helpers';
import GestorApprovalsPage from '@/pages/sicoob/GestorApprovalsPage';

const mocks = vi.hoisted(() => ({
  listPending: vi.fn(),
  listHistory: vi.fn(),
}));

vi.mock('@/services/sicoob/approvalService', () => ({
  sicoobApprovalService: {
    listPendingApprovals: mocks.listPending,
    listApprovalHistory: mocks.listHistory,
    approveOrder: vi.fn(),
    rejectOrder: vi.fn(),
    approveOrdersInBatch: vi.fn(),
  },
}));

vi.mock('@/components/sicoob/LimitIncreaseApprovalsCard', () => ({
  LimitIncreaseApprovalsCard: () => <div>card aumento</div>,
}));

vi.mock('@/components/sicoob/ManagerNotificationChannelsCard', () => ({
  ManagerNotificationChannelsCard: () => <div>card notificações</div>,
}));

const historico = [
  {
    id: 'req-1',
    order_id: 'order-1',
    requester_id: 'user-solicitante',
    approver_id: 'user-gestor',
    status: 'approved',
    rejection_reason: null,
    amount_at_request: 12500,
    threshold_at_request: 10000,
    created_at: '2026-12-01T10:00:00.000Z',
    updated_at: '2026-12-02T11:30:00.000Z',
    approver_name: 'Gestor Sicoob',
    requester_name: 'Comprador Singular',
    sicoob_orders: { id: 'order-1', postos_atendimento: { nome: 'PA CENTRO' } },
  },
  {
    id: 'req-2',
    order_id: 'order-2',
    requester_id: 'user-solicitante',
    approver_id: 'user-gestor',
    status: 'rejected',
    rejection_reason: 'Verba comprometida',
    amount_at_request: 30000,
    threshold_at_request: 20000,
    created_at: '2026-11-20T09:00:00.000Z',
    updated_at: '2026-11-21T08:00:00.000Z',
    approver_name: 'Gestor Sicoob',
    requester_name: 'Comprador PAC',
    sicoob_orders: { id: 'order-2', postos_atendimento: { nome: 'PA NORTE' } },
  },
];

describe('GestorApprovalsPage — histórico de alçadas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listPending.mockResolvedValue([]);
  });

  it('mostra valor e limite da época de cada decisão', async () => {
    mocks.listHistory.mockResolvedValue(historico);
    renderWithProviders(<GestorApprovalsPage />);

    expect(await screen.findByText('Histórico de Aprovações')).toBeInTheDocument();
    expect(await screen.findByText('PA CENTRO')).toBeInTheDocument();
    expect(screen.getByText('PA NORTE')).toBeInTheDocument();
    expect(screen.getByText(/Limite na época: R\$\s*10\.000,00/)).toBeInTheDocument();
    expect(screen.getByText(/Limite na época: R\$\s*20\.000,00/)).toBeInTheDocument();
    // o gestor aparece nas duas linhas: quem decidiu, nao um por decisao
    expect(screen.getAllByText('Gestor Sicoob')).toHaveLength(2);
  });

  it('filtra por decisão sem refazer a consulta', async () => {
    mocks.listHistory.mockResolvedValue(historico);
    renderWithProviders(<GestorApprovalsPage />);
    await screen.findByText('PA CENTRO');

    await userEvent.click(screen.getByRole('button', { name: 'Rejeitadas' }));

    expect(screen.getByText('PA NORTE')).toBeInTheDocument();
    expect(screen.queryByText('PA CENTRO')).not.toBeInTheDocument();
    expect(mocks.listHistory).toHaveBeenCalledTimes(1);
  });

  it('estado vazio explica que não há decisão registrada', async () => {
    mocks.listHistory.mockResolvedValue([]);
    renderWithProviders(<GestorApprovalsPage />);

    expect(await screen.findByText('Nenhuma decisão registrada ainda.')).toBeInTheDocument();
  });

  it('erro no histórico não derruba a fila de pendentes e permite tentar de novo', async () => {
    mocks.listHistory.mockRejectedValueOnce(new Error('boom'));
    renderWithProviders(<GestorApprovalsPage />);

    const alerta = await screen.findByRole('alert');
    expect(within(alerta).getByText('Não foi possível carregar o histórico.')).toBeInTheDocument();

    mocks.listHistory.mockResolvedValueOnce(historico);
    await userEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    await waitFor(() => expect(mocks.listHistory).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('PA CENTRO')).toBeInTheDocument();
  });
});
