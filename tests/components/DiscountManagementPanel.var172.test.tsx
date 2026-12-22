/**
 * VAR-172 - jornada de aprovacao de desconto.
 *
 * O spec E2E existente so confirma que /admin/usuarios?tab=discounts manda
 * para /login quando nao ha sessao: redirecionamento nao e a jornada. Aqui a
 * jornada real - vendedor pede, admin ve o pedido com o limite, aprova ou
 * rejeita - e verificada com solicitacoes deterministicas.
 */
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DiscountApprovalWithQuote } from '@/hooks/useDiscountApproval';

const navegar = vi.fn();
vi.mock('react-router-dom', () => ({ useNavigate: () => navegar }));

const buscarPendentes = vi.fn();
const responder = vi.fn();
let solicitacoes: DiscountApprovalWithQuote[] = [];
let carregando = false;

vi.mock('@/hooks/useDiscountApproval', () => ({
  useDiscountApproval: () => ({
    pendingRequests: solicitacoes,
    isLoading: carregando,
    fetchPendingRequests: buscarPendentes,
    respondToApproval: responder,
  }),
}));

vi.mock('@/hooks/useSellerDiscountLimits', () => ({
  useSellerDiscountLimits: () => ({
    limits: [],
    isLoading: false,
    fetchAllLimits: vi.fn(),
    setLimit: vi.fn(),
    deleteLimit: vi.fn(),
  }),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({ select: () => ({ order: () => Promise.resolve({ data: [] }) }) }),
  },
}));

import { DiscountManagementPanel } from '@/components/admin/DiscountManagementPanel';

function solicitacao(over: Partial<DiscountApprovalWithQuote> = {}): DiscountApprovalWithQuote {
  return {
    id: 'req-1',
    quote_id: 'quote-1',
    seller_id: 'seller-1',
    requested_discount_percent: 18,
    max_allowed_percent: 10,
    status: 'pending',
    admin_id: null,
    admin_notes: null,
    seller_notes: 'Cliente pediu desconto para fechar',
    responded_at: null,
    created_at: '2026-11-20T12:00:00Z',
    updated_at: '2026-11-20T12:00:00Z',
    quote: {
      quote_number: 'ORC-2026-0042',
      client_name: 'Cooperativa Central',
      client_company: null,
      total: 4200,
      subtotal: 4200,
    },
    seller: { full_name: 'Ana Vendedora', email: 'ana@coop.coop.br' },
    ...over,
  } as DiscountApprovalWithQuote;
}

/** Abre a aba de aprovacoes, que e onde a jornada acontece. */
function abrirAprovacoes() {
  render(<DiscountManagementPanel />);
  const aba = screen.getByRole('tab', { name: /Aprovações/i });
  fireEvent.mouseDown(aba, { button: 0, ctrlKey: false });
  fireEvent.click(aba);
}

beforeEach(() => {
  vi.clearAllMocks();
  solicitacoes = [];
  carregando = false;
});

describe('Approval de desconto (VAR-172)', () => {
  it('admin ve o pedido com desconto solicitado e limite autorizado', async () => {
    solicitacoes = [solicitacao()];
    abrirAprovacoes();

    expect(await screen.findByText('ORC-2026-0042')).toBeTruthy();
    expect(screen.getByText('18%')).toBeTruthy();
    expect(screen.getByText('10%')).toBeTruthy();
    expect(screen.getByText('Ana Vendedora')).toBeTruthy();
    expect(screen.getByText('Cliente pediu desconto para fechar')).toBeTruthy();
    expect(screen.getByText(/R\$\s*4\.200,00/)).toBeTruthy();
  });

  it('aprovar exige confirmacao e registra a decisao vinculada ao pedido', async () => {
    responder.mockResolvedValue(true);
    solicitacoes = [solicitacao()];
    abrirAprovacoes();

    fireEvent.click(await screen.findByRole('button', { name: /Aprovar/i }));

    const dialogo = await screen.findByRole('dialog');
    expect(within(dialogo).getByText(/Aprovar Desconto/i)).toBeTruthy();
    expect(responder).not.toHaveBeenCalled();

    fireEvent.click(within(dialogo).getByRole('button', { name: /Confirmar Aprova/i }));

    expect(responder).toHaveBeenCalledWith('req-1', true, '');
    expect(buscarPendentes).toHaveBeenCalled();
  });

  it('rejeitar leva o motivo e registra como rejeicao', async () => {
    responder.mockResolvedValue(true);
    solicitacoes = [solicitacao()];
    abrirAprovacoes();

    fireEvent.click(await screen.findByRole('button', { name: /Rejeitar/i }));

    const dialogo = await screen.findByRole('dialog');
    expect(within(dialogo).getByText(/Rejeitar Desconto/i)).toBeTruthy();
    const campo = within(dialogo).getByLabelText(/Motivo da rejeição/i);
    fireEvent.change(campo, { target: { value: 'Margem insuficiente' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: /Confirmar Rejei/i }));

    expect(responder).toHaveBeenCalledWith('req-1', false, 'Margem insuficiente');
  });

  it('filtro por pendentes separa o que ainda espera decisao', async () => {
    solicitacoes = [
      solicitacao(),
      solicitacao({ id: 'req-2', status: 'approved', quote: { quote_number: 'ORC-2026-0099', client_name: null, client_company: 'Cooperativa Sul', total: 900, subtotal: 900 } }),
    ];
    abrirAprovacoes();

    fireEvent.click(await screen.findByRole('button', { name: /Pendentes/i }));

    expect(screen.getByText('ORC-2026-0042')).toBeTruthy();
    // AnimatePresence mantem o card durante a saida: aguardar a animacao terminar.
    await waitFor(() => expect(screen.queryByText('ORC-2026-0099')).toBeNull());
  });

  it('sem solicitacoes a tela diz que nao ha nada pendente, em vez de ficar em branco', async () => {
    abrirAprovacoes();
    fireEvent.click(await screen.findByRole('button', { name: /Pendentes/i }));

    expect(await screen.findByText('Nenhuma solicitação pendente')).toBeTruthy();
    expect(screen.getByText('Todas as solicitações foram respondidas')).toBeTruthy();
  });
});