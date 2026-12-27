import type { ReactElement } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  ingest: vi.fn(),
  updateShipment: vi.fn(),
  uploadInvoice: vi.fn(),
  addInvoice: vi.fn(),
  // Referência estável entre renders, como o cache do react-query.
  shipment: null as null | {
    carrier_name: string;
    tracking_code: string;
    estimated_delivery: string | null;
  },
}));

vi.mock('@/hooks/sicoob/useSicoobFulfillment', () => ({
  useSicoobShipment: () => ({ data: mocks.shipment, isLoading: false }),
  useUpdateSicoobShipment: () => ({ mutateAsync: mocks.updateShipment, isPending: false }),
}));

vi.mock('@/hooks/orders/extensions', () => ({
  useOrderInvoices: () => ({
    invoices: [],
    addInvoice: { mutateAsync: mocks.addInvoice },
    uploadFile: mocks.uploadInvoice,
    getInvoiceDownloadUrl: vi.fn(),
    isLoading: false,
    error: null,
  }),
}));

vi.mock('@/hooks/sicoob/useOrderReceipt', () => ({
  useOrderReceipt: () => ({
    data: { consolidated: false, items: [], receipts: [] },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useRecordOrderReceipt: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/services/sicoob/documentIngestService', () => ({
  sicoobDocumentIngestService: { ingest: mocks.ingest },
}));

vi.mock('@/hooks/orders/extensions/useOrderLogisticsTracking', () => ({
  useOrderLogisticsTracking: () => ({
    tracking: null,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    saveTracking: { mutateAsync: vi.fn(), isPending: false },
  }),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { storage: { from: () => ({ createSignedUrl: vi.fn() }) } },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/hooks/sicoob/useOrderItemDistribution', () => ({
  useOrderItemDistributionBalance: () => ({ data: [], isLoading: false }),
  useCooperativaActivePas: () => ({ data: [], isLoading: false }),
}));

import { OrderInvoicesTab } from '@/components/sicoob/orders/OrderInvoicesTab';
import { OrderLogisticsTab } from '@/components/sicoob/orders/OrderLogisticsTab';

function renderWithQueryClient(
  ui: ReactElement,
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
) {
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

describe('controles operacionais de pedidos', () => {
  beforeEach(() => {
    mocks.shipment = null;
    mocks.updateShipment.mockReset();
  });

  it('não oferece anexar NF para quem não gerencia o pedido', () => {
    render(<OrderInvoicesTab orderId="pedido-1" canManage={false} />);

    expect(screen.queryByText('Anexar Nova Nota Fiscal')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Número da NF')).not.toBeInTheDocument();
    expect(screen.getByText('Nenhuma nota fiscal anexada a este pedido.')).toBeInTheDocument();
  });

  it('bloqueia rastreio e comprovante mesmo se um evento for disparado fora da interface', () => {
    const { container } = renderWithQueryClient(
      <OrderLogisticsTab orderId="pedido-1" orderStatus="in_transit" canManage={false} />,
    );

    expect(screen.getByRole('button', { name: 'Confirmar rastreio' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Enviar comprovante/ })).toBeDisabled();

    const fileInput = container.querySelector('input[type="file"]');
    expect(fileInput).not.toBeNull();
    fireEvent.change(fileInput!, {
      target: { files: [new File(['comprovante'], 'entrega.png', { type: 'image/png' })] },
    });

    expect(mocks.ingest).not.toHaveBeenCalled();
    expect(mocks.updateShipment).not.toHaveBeenCalled();
  });

  const remessa = {
    carrier_name: 'Braspress',
    tracking_code: 'BR123',
    estimated_delivery: '2027-01-10',
  };

  function renderTracking(queryClient?: QueryClient) {
    renderWithQueryClient(
      <OrderLogisticsTab orderId="pedido-1" orderStatus="in_transit" canManage />,
      queryClient,
    );
    return screen.getByLabelText('Previsão de entrega');
  }

  function confirmTracking() {
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar rastreio' }));
  }

  it('mostra a previsão salva sem voltar um dia e envia a data trocada', () => {
    mocks.shipment = remessa;
    const forecast = renderTracking();

    expect(screen.getByText('10/01/2027')).toBeInTheDocument();
    expect(forecast).toHaveValue('2027-01-10');

    fireEvent.change(forecast, { target: { value: '2027-01-15' } });
    confirmTracking();

    expect(mocks.updateShipment).toHaveBeenCalledWith(
      expect.objectContaining({ estimatedDelivery: '2027-01-15' }),
    );
  });

  it('avisa que a data salva é mantida quando o campo é esvaziado', () => {
    mocks.shipment = remessa;
    const forecast = renderTracking();

    fireEvent.change(forecast, { target: { value: '' } });

    expect(forecast).toHaveAccessibleDescription(
      /A previsão salva \(10\/01\/2027\) não pode ser apagada/,
    );
    confirmTracking();
    expect(mocks.updateShipment.mock.calls[0]![0].estimatedDelivery).toBeUndefined();
  });

  it('não envia previsão quando a remessa não tem data', () => {
    mocks.shipment = { ...remessa, estimated_delivery: null };
    const forecast = renderTracking();

    expect(forecast).toHaveAccessibleDescription('Salva junto com transportadora e rastreio.');
    confirmTracking();

    expect(mocks.updateShipment).toHaveBeenCalledTimes(1);
    expect(mocks.updateShipment.mock.calls[0]![0].estimatedDelivery).toBeUndefined();
  });

  it('não envia ano com mais de quatro dígitos ou anterior a 2000', () => {
    mocks.shipment = remessa;
    const forecast = renderTracking();

    for (const value of ['20270-01-10', '0027-01-10']) {
      fireEvent.change(forecast, { target: { value } });

      expect(forecast).toHaveAccessibleDescription(/quatro dígitos/);
      expect(screen.getByRole('button', { name: 'Confirmar rastreio' })).toBeDisabled();
    }
    confirmTracking();
    expect(mocks.updateShipment).not.toHaveBeenCalled();
  });

  it('não quebra a aba com um ano inválido já salvo e deixa corrigir', () => {
    mocks.shipment = { ...remessa, estimated_delivery: '20270-01-10' };
    const forecast = renderTracking();

    expect(screen.getByText('20270-01-10')).toBeInTheDocument();
    fireEvent.change(forecast, { target: { value: '2027-01-10' } });

    expect(screen.getByRole('button', { name: 'Confirmar rastreio' })).toBeEnabled();
  });

  it('bloqueia o envio quando a data está incompleta, mesmo sem evento de mudança', () => {
    mocks.shipment = { ...remessa, estimated_delivery: null };
    const forecast = renderTracking();
    // O jsdom não simula a digitação parcial: o navegador mantém value="" e marca badInput.
    Object.defineProperty(forecast, 'validity', { value: { badInput: true } });

    fireEvent.blur(forecast);

    expect(forecast).toHaveAccessibleDescription(/Data incompleta ou inválida/);
    expect(screen.getByRole('button', { name: 'Confirmar rastreio' })).toBeDisabled();
  });

  it('descarta o relatório de logística em cache ao salvar o rastreio', async () => {
    mocks.shipment = remessa;
    const queryClient = new QueryClient();
    queryClient.setQueryData(['sicoob-logistics'], []);
    renderTracking(queryClient);

    confirmTracking();

    await waitFor(() => expect(queryClient.getQueryData(['sicoob-logistics'])).toBeUndefined());
  });
});
