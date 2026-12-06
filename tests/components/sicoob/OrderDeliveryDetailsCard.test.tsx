/**
 * order_logistics_tracking guarda peso, volumes, quem recebeu e o link da
 * transportadora. A tela precisa provar que falha de leitura não passa por
 * "sem dado", que só quem gerencia edita, e que o formulário converte vírgula.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  estado: {
    tracking: null as unknown,
    isLoading: false,
    error: null as unknown,
  },
  refetch: vi.fn(),
  mutateAsync: vi.fn(),
}));

vi.mock('@/hooks/orders/extensions/useOrderLogisticsTracking', () => ({
  useOrderLogisticsTracking: () => ({
    tracking: mocks.estado.tracking,
    isLoading: mocks.estado.isLoading,
    error: mocks.estado.error,
    refetch: mocks.refetch,
    saveTracking: { mutateAsync: mocks.mutateAsync, isPending: false },
  }),
}));

import { OrderDeliveryDetailsCard } from '@/components/sicoob/orders/OrderDeliveryDetailsCard';

const ENTREGA = {
  id: 'entrega-1',
  tracking_code: 'BR123',
  carrier: 'Braspress',
  carrier_url: 'https://braspress.com/rastreio/BR123',
  estimated_delivery: '2026-12-10',
  actual_delivery_at: null,
  recipient_name: 'Portaria do PA',
  weight_kg: 12.5,
  volumes: 3,
  notes: 'Entregar em horário comercial',
  updated_at: '2026-12-02T14:30:00Z',
};

describe('OrderDeliveryDetailsCard', () => {
  beforeEach(() => {
    mocks.estado.tracking = null;
    mocks.estado.isLoading = false;
    mocks.estado.error = null;
    mocks.refetch.mockReset();
    mocks.mutateAsync.mockReset();
  });

  it('mostra a falha de leitura como alerta e não como ausência de dado', () => {
    mocks.estado.error = new Error('permission denied for table order_logistics_tracking');

    render(<OrderDeliveryDetailsCard orderId="pedido-1" canManage />);

    const alerta = screen.getByRole('alert');
    expect(alerta.textContent).toContain('permission denied for table order_logistics_tracking');
    expect(screen.queryByText('Nenhum detalhe de entrega informado.')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Informar detalhes' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });

  it('não oferece informar detalhes a quem não gerencia o pedido', () => {
    render(<OrderDeliveryDetailsCard orderId="pedido-1" canManage={false} />);

    screen.getByText('Nenhum detalhe de entrega informado.');
    expect(screen.queryByRole('button', { name: 'Informar detalhes' })).toBeNull();
  });

  it('exibe peso, volumes, recebedor e o link da transportadora', () => {
    mocks.estado.tracking = ENTREGA;

    render(<OrderDeliveryDetailsCard orderId="pedido-1" canManage />);

    screen.getByText('Portaria do PA');
    screen.getByText('12.5 kg');
    screen.getByText('3');
    screen.getByText('Entregar em horário comercial');
    const link = screen.getByRole('link', { name: /Acompanhar na transportadora/ });
    expect(link.getAttribute('href')).toBe('https://braspress.com/rastreio/BR123');
    screen.getByRole('button', { name: 'Editar detalhes' });
  });

  it('converte vírgula em ponto e manda campo vazio como nulo', () => {
    render(<OrderDeliveryDetailsCard orderId="pedido-1" canManage />);

    fireEvent.click(screen.getByRole('button', { name: 'Informar detalhes' }));
    fireEvent.change(screen.getByLabelText('Quem recebeu'), { target: { value: ' Maria ' } });
    fireEvent.change(screen.getByLabelText('Peso (kg)'), { target: { value: '12,5' } });
    fireEvent.change(screen.getByLabelText('Volumes'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar detalhes' }));

    expect(mocks.mutateAsync).toHaveBeenCalledWith({
      recipientName: 'Maria',
      weightKg: 12.5,
      volumes: 3,
      carrierUrl: null,
      notes: null,
    });
  });

  it('abre o formulário já preenchido com o que está salvo', () => {
    mocks.estado.tracking = ENTREGA;

    render(<OrderDeliveryDetailsCard orderId="pedido-1" canManage />);
    fireEvent.click(screen.getByRole('button', { name: 'Editar detalhes' }));

    const peso = screen.getByLabelText('Peso (kg)') as HTMLInputElement;
    const volumes = screen.getByLabelText('Volumes') as HTMLInputElement;
    expect(peso.value).toBe('12.5');
    expect(volumes.value).toBe('3');
  });

  it('traduz a negação da RLS em frase para o usuário', async () => {
    const modulo = await vi.importActual<
      typeof import('@/hooks/orders/extensions/useOrderLogisticsTracking')
    >('@/hooks/orders/extensions/useOrderLogisticsTracking');

    expect(modulo.mensagemDeFalhaNaEntrega({ code: '42501' })).toBe(
      'Seu perfil não tem permissão para editar os detalhes de entrega deste pedido.',
    );
    expect(modulo.mensagemDeFalhaNaEntrega(new Error('timeout'))).toBe('timeout');
  });
});
