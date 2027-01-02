import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getShipment, distributionCard } = vi.hoisted(() => ({ getShipment: vi.fn(), distributionCard: vi.fn(() => null) }));

vi.mock('@/services/sicoob/fulfillmentService', () => ({
  sicoobFulfillmentService: { getShipment, updateShipment: vi.fn() },
}));
vi.mock('@/services/sicoob/documentIngestService', () => ({
  sicoobDocumentIngestService: { ingest: vi.fn() },
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('@/components/sicoob/orders/OrderDeliveryDetailsCard', () => ({
  OrderDeliveryDetailsCard: () => null,
}));
vi.mock('@/components/sicoob/orders/OrderDestinationDistributionCard', () => ({
  OrderDestinationDistributionCard: distributionCard,
}));

import { OrderLogisticsTab } from '@/components/sicoob/orders/OrderLogisticsTab';

function renderTab() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <OrderLogisticsTab orderId="pedido-1" orderStatus="in_transit" cooperativeId="coop-1" canManage />
    </QueryClientProvider>,
  );
}

describe('OrderLogisticsTab', () => {
  beforeEach(() => vi.clearAllMocks());

  it('mostra erro com nova tentativa em vez de fingir que não há remessa', async () => {
    getShipment.mockRejectedValueOnce(new Error('falha de rede')).mockResolvedValue(null);
    renderTab();

    expect(await screen.findByText('Não foi possível carregar a remessa deste pedido.')).toBeInTheDocument();
    expect(screen.queryByText('Não informada')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirmar rastreio' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(await screen.findByText('Não informada')).toBeInTheDocument();
    expect(getShipment).toHaveBeenCalledTimes(2);
  });

  it('exibe a previsão de entrega sem recuar um dia no fuso do Brasil', async () => {
    getShipment.mockResolvedValue({
      carrier_name: 'Correios', tracking_code: 'AB123', estimated_delivery: '2026-12-30', delivery_photo_path: null,
    });
    renderTab();

    expect(await screen.findByText('30/12/2026')).toBeInTheDocument();
  });

  it('entrega a cooperativa do pedido à distribuição por destino, que lista os PAs por ela', async () => {
    getShipment.mockResolvedValue(null);
    renderTab();

    expect(await screen.findByText('Não informada')).toBeInTheDocument();
    expect(distributionCard).toHaveBeenCalledWith(expect.objectContaining({ cooperativeId: 'coop-1' }), expect.anything());
  });
});
