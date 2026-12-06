/**
 * order_payments é o dinheiro que entrou. A tela precisa provar três coisas:
 * falha de leitura não vira "nenhuma baixa", o comprovante externo abre, e a
 * negação da RLS chega ao usuário como frase.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  estado: {
    receipts: [] as unknown[],
    isLoading: false,
    error: null as unknown,
  },
  refetch: vi.fn(),
  mutateAsync: vi.fn(),
  createSignedUrl: vi.fn(),
}));

vi.mock('@/hooks/orders/extensions/useOrderPaymentReceipts', () => ({
  useOrderPaymentReceipts: () => ({
    receipts: mocks.estado.receipts,
    isLoading: mocks.estado.isLoading,
    error: mocks.estado.error,
    refetch: mocks.refetch,
    registerReceipt: { mutateAsync: mocks.mutateAsync, isPending: false },
  }),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { storage: { from: () => ({ createSignedUrl: mocks.createSignedUrl }) } },
}));

import { OrderPaymentReceiptsCard } from '@/components/sicoob/orders/OrderPaymentReceiptsCard';

const BAIXA = {
  id: 'baixa-1',
  invoice_id: null,
  amount: 1234.5,
  payment_method: 'PIX',
  payment_date: '2026-12-02',
  receipt_url: 'https://comprovantes.sicoob.com.br/abc',
  reference: 'CONC-9',
  notes: 'Entrada parcial confirmada pelo financeiro',
  created_at: '2026-12-02T14:30:00Z',
};

describe('OrderPaymentReceiptsCard', () => {
  beforeEach(() => {
    mocks.estado.receipts = [];
    mocks.estado.isLoading = false;
    mocks.estado.error = null;
    mocks.refetch.mockReset();
    mocks.mutateAsync.mockReset();
    mocks.createSignedUrl.mockReset();
    mocks.createSignedUrl.mockResolvedValue({
      data: { signedUrl: 'https://cofre/assinado' },
      error: null,
    });
  });

  it('avisa que está carregando em vez de dizer que não há baixa', () => {
    mocks.estado.isLoading = true;

    render(<OrderPaymentReceiptsCard orderId="pedido-1" />);

    screen.getByText('Carregando baixas…');
    expect(screen.queryByText('Nenhuma baixa registrada.')).toBeNull();
  });

  it('mostra a falha de leitura como alerta com o motivo e deixa tentar de novo', () => {
    mocks.estado.error = new Error('permission denied for table order_payments');

    render(<OrderPaymentReceiptsCard orderId="pedido-1" />);

    const alerta = screen.getByRole('alert');
    expect(alerta.textContent).toContain('permission denied for table order_payments');
    expect(screen.queryByText('Nenhuma baixa registrada.')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });

  it('diz que não há baixa registrada sem fingir erro', () => {
    render(<OrderPaymentReceiptsCard orderId="pedido-1" />);

    screen.getByText('Nenhuma baixa registrada.');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('lista a baixa com valor, data e comprovante externo', () => {
    mocks.estado.receipts = [BAIXA];

    render(<OrderPaymentReceiptsCard orderId="pedido-1" />);

    screen.getByText('02/12/2026');
    screen.getByText('Entrada parcial confirmada pelo financeiro');
    const link = screen.getByRole('link', { name: /Ver comprovante/ });
    expect(link.getAttribute('href')).toBe('https://comprovantes.sicoob.com.br/abc');
    expect(mocks.createSignedUrl).not.toHaveBeenCalled();
  });

  it('só libera o registro quando valor, data e meio estão preenchidos', () => {
    render(<OrderPaymentReceiptsCard orderId="pedido-1" />);

    const botao = screen.getByRole('button', { name: 'Registrar baixa' });
    expect(botao.hasAttribute('disabled')).toBe(true);

    fireEvent.change(screen.getByLabelText('Valor recebido'), { target: { value: '1234,50' } });
    fireEvent.change(screen.getByLabelText('Data do recebimento'), {
      target: { value: '2026-12-02' },
    });
    fireEvent.change(screen.getByLabelText('Meio de pagamento'), { target: { value: 'PIX' } });
    expect(botao.hasAttribute('disabled')).toBe(false);

    fireEvent.click(botao);
    expect(mocks.mutateAsync).toHaveBeenCalledWith({
      amount: 1234.5,
      paymentDate: '2026-12-02',
      paymentMethod: 'PIX',
      reference: null,
      receiptUrl: null,
      notes: null,
    });
  });

  it('traduz a negação da RLS em frase para o usuário', async () => {
    const modulo = await vi.importActual<
      typeof import('@/hooks/orders/extensions/useOrderPaymentReceipts')
    >('@/hooks/orders/extensions/useOrderPaymentReceipts');

    expect(modulo.mensagemDeFalhaNaBaixa({ code: '42501', message: 'row-level security' })).toBe(
      'Seu perfil não tem permissão para registrar baixa neste pedido.',
    );
    expect(modulo.mensagemDeFalhaNaBaixa(new Error('timeout'))).toBe('timeout');
  });
});
