import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  load: vi.fn(),
  record: vi.fn(),
  ingest: vi.fn(),
}));

vi.mock('@/services/sicoob/orderReceiptService', () => ({
  sicoobOrderReceiptService: { load: mocks.load, record: mocks.record },
}));
vi.mock('@/services/sicoob/documentIngestService', () => ({
  sicoobDocumentIngestService: { ingest: mocks.ingest },
}));
vi.mock('@/hooks/sicoob/useOrderIncidents', () => ({
  orderIncidentsKeys: { byOrder: (id: string) => ['incidents', id] },
}));
vi.mock('@/stores/useConfirmDialogStore', () => ({ askConfirm: vi.fn(async () => true) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { OrderReceiptCard } from '@/components/sicoob/orders/OrderReceiptCard';
import type { OrderStatus } from '@/types/sicoob/orders';

const data = {
  consolidated: false,
  items: [{ id: 'i1', product_name: 'Caneta', quantity: 10 }],
  receipts: [],
};

function renderCard(orderStatus: OrderStatus = 'in_transit', canManage = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <OrderReceiptCard orderId="pedido-1" orderStatus={orderStatus} canManage={canManage} />
    </QueryClientProvider>,
  );
}

const submitButton = () => screen.getByRole('button', { name: 'Registrar conferência' });
const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const proof = new File(['x'], 'canhoto.png', { type: 'image/png' });

describe('OrderReceiptCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.load.mockResolvedValue(data);
    mocks.ingest.mockResolvedValue({ documentId: 'doc-1' });
    mocks.record.mockResolvedValue('receipt-1');
  });

  it('mostra carregando e depois erro com nova tentativa', async () => {
    mocks.load.mockRejectedValueOnce(new Error('falhou'));
    renderCard();
    expect(screen.getByRole('status')).toHaveTextContent('Carregando conferência');
    fireEvent.click(await screen.findByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByText('Caneta')).toBeInTheDocument();
    expect(screen.getByText('Nenhuma conferência registrada.')).toBeInTheDocument();
  });

  it('não oferece formulário antes do envio nem para quem não gerencia', async () => {
    const first = renderCard('in_production');
    expect(await screen.findByText(/liberada depois que o pedido é enviado/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Registrar conferência' })).not.toBeInTheDocument();
    first.unmount();
    renderCard('in_transit', false);
    await screen.findByText('Caneta');
    expect(screen.queryByRole('button', { name: 'Registrar conferência' })).not.toBeInTheDocument();
  });

  it('manda o pedido consolidado para o lote', async () => {
    mocks.load.mockResolvedValue({ ...data, consolidated: true });
    renderCard();
    expect(await screen.findByText(/lote consolidado/)).toBeInTheDocument();
  });

  it('não envia sem comprovante', async () => {
    renderCard();
    await screen.findByText('Caneta');
    type(/Recebidas/, '10');
    fireEvent.click(submitButton());
    expect(await screen.findByRole('alert')).toHaveTextContent('Anexe o comprovante');
    expect(mocks.ingest).not.toHaveBeenCalled();
  });

  it('envia o comprovante à quarentena e repete com a mesma chave após falha', async () => {
    mocks.record.mockRejectedValueOnce(new Error('rede'));
    renderCard();
    await screen.findByText('Caneta');
    type(/Recebidas/, '8');
    type(/Faltantes/, '2');
    type(/Observação/, 'faltaram duas unidades');
    fireEvent.change(screen.getByLabelText(/Comprovante \(/), { target: { files: [proof] } });

    fireEvent.click(submitButton());
    await waitFor(() => expect(mocks.record).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(submitButton()).toBeEnabled());
    fireEvent.click(submitButton());
    await waitFor(() => expect(mocks.record).toHaveBeenCalledTimes(2));

    expect(mocks.ingest).toHaveBeenCalledTimes(1);
    expect(mocks.ingest).toHaveBeenCalledWith('pedido-1', 'delivery_proof', proof);
    const [first, second] = mocks.record.mock.calls.map(([input]) => input);
    expect(second).toEqual(first);
    expect(first).toMatchObject({
      documentId: 'doc-1',
      lines: [{ order_item_id: 'i1', received: 8, damaged: 0, missing: 2 }],
    });
  });

  it('some quando o banco ainda não tem a conferência', async () => {
    mocks.load.mockResolvedValue(null);
    const { container } = renderCard();
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  const fillAndSubmit = async (received: string) => {
    await screen.findByText('Caneta');
    type(/Recebidas/, received);
    fireEvent.change(screen.getByLabelText(/Comprovante \(/), { target: { files: [proof] } });
    fireEvent.click(submitButton());
  };

  it('mantém o digitado e a chave quando a releitura falha depois do envio', async () => {
    mocks.record.mockRejectedValueOnce(new Error('rede'));
    renderCard();
    await screen.findByText('Caneta');
    mocks.load.mockRejectedValueOnce(new Error('rede'));
    await fillAndSubmit('4');

    expect(
      await screen.findByText('Não foi possível atualizar a conferência.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Recebidas/)).toHaveValue(4);
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    await waitFor(() =>
      expect(
        screen.queryByText('Não foi possível atualizar a conferência.'),
      ).not.toBeInTheDocument(),
    );
    fireEvent.click(submitButton());
    await waitFor(() => expect(mocks.record).toHaveBeenCalledTimes(2));

    expect(mocks.ingest).toHaveBeenCalledTimes(1);
    const [first, second] = mocks.record.mock.calls.map(([input]) => input);
    expect(second).toEqual(first);
  });

  it('limpa o formulário quando a releitura mostra que o envio foi gravado', async () => {
    mocks.record.mockImplementationOnce(async (input: { idempotencyKey: string }) => {
      mocks.load.mockResolvedValue({
        ...data,
        receipts: [
          {
            id: 'receipt-1',
            idempotency_key: input.idempotencyKey,
            notes: null,
            received_at: '2026-12-26T12:00:00Z',
            received_by_name: 'Gerente',
            proof_url: null,
            lines: [
              {
                order_item_id: 'i1',
                received_quantity: 8,
                damaged_quantity: 0,
                missing_quantity: 0,
              },
            ],
          },
        ],
      });
      throw new Error('resposta perdida');
    });
    renderCard();
    await fillAndSubmit('8');

    expect(await screen.findByText('Conferências registradas')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText(/Recebidas/)).toHaveValue(null));
    expect(mocks.record).toHaveBeenCalledTimes(1);
  });

  const savedReceipt = (key: string, received: number) => ({
    id: 'receipt-1',
    idempotency_key: key,
    notes: null,
    received_at: '2026-12-26T12:00:00Z',
    received_by_name: 'Gerente',
    proof_url: null,
    lines: [
      {
        order_item_id: 'i1',
        received_quantity: received,
        damaged_quantity: 0,
        missing_quantity: 0,
      },
    ],
  });

  it('reconhece o envio gravado mesmo depois de o formulário ter sido corrigido', async () => {
    mocks.record.mockRejectedValueOnce(new Error('resposta perdida'));
    renderCard();
    await fillAndSubmit('4');
    await waitFor(() => expect(mocks.record).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(submitButton()).toBeEnabled());

    const firstKey = mocks.record.mock.calls[0][0].idempotencyKey;
    mocks.load.mockResolvedValue({ ...data, receipts: [savedReceipt(firstKey, 4)] });
    mocks.record.mockRejectedValueOnce(new Error('Comprovante já utilizado.'));
    type(/Recebidas/, '5');
    fireEvent.click(submitButton());

    await waitFor(() => expect(screen.getByLabelText(/Recebidas/)).toHaveValue(null));
    expect(mocks.record).toHaveBeenCalledTimes(2);
  });

  it('deixa apagar o digitado em item que outra conferência zerou', async () => {
    const two = {
      ...data,
      items: [...data.items, { id: 'i2', product_name: 'Copo', quantity: 3 }],
    };
    mocks.load.mockResolvedValueOnce(two);
    mocks.load.mockResolvedValue({ ...two, receipts: [savedReceipt('outra-chave', 10)] });
    mocks.record.mockRejectedValueOnce(new Error('a soma passa do pedido'));
    renderCard();
    await screen.findByText('Copo');
    type(/Recebidas de Caneta/, '10');
    fireEvent.change(screen.getByLabelText(/Comprovante \(/), { target: { files: [proof] } });
    fireEvent.click(submitButton());
    expect(await screen.findByText('Conferências registradas')).toBeInTheDocument();
    await waitFor(() => expect(submitButton()).toBeEnabled());

    type(/Recebidas de Caneta/, '');
    type(/Recebidas de Copo/, '3');
    fireEvent.click(submitButton());
    await waitFor(() => expect(mocks.record).toHaveBeenCalledTimes(2));
    expect(mocks.record.mock.calls[1][0].lines).toEqual([
      { order_item_id: 'i2', received: 3, damaged: 0, missing: 0 },
    ]);
  });
});
