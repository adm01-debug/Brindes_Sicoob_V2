/**
 * `duplicate_order_atomic` já existia no banco e o hook já existia no front,
 * mas nenhuma tela chamava. Este teste fixa a fiação: o card dispara a RPC e,
 * com o pedido novo na mão, a tela vai para ele.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  useOrdersList: vi.fn(),
  duplicateOrder: vi.fn(),
  navigate: vi.fn(),
}));

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return {
    ...actual,
    useNavigate: () => mocks.navigate,
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
  };
});
vi.mock('@/hooks/orders/useOrders', () => ({
  useOrdersList: mocks.useOrdersList,
  useOrderActions: () => ({ duplicateOrder: mocks.duplicateOrder }),
  ORDER_STATUS_LABELS: {},
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'vendedor-1' } }) }));
vi.mock('@/lib/auth/visibility-scope', () => ({ useSalesScope: () => ({}) }));
vi.mock('@/hooks/useRealtimeSync', () => ({ useRealtimeSync: () => undefined }));
vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock('@/utils/orderExportUtils', () => ({ exportToExcel: vi.fn(), exportToPDF: vi.fn() }));
vi.mock('@/components/seo/PageSEO', () => ({ PageSEO: () => null }));
vi.mock('@/components/common/PersistentBreadcrumbs', () => ({ PersistentBreadcrumbs: () => null }));
vi.mock('@/components/common/ScopeBadge', () => ({ ScopeBadge: () => null }));
vi.mock('@/components/orders/OrderStatsBar', () => ({ OrderStatsBar: () => null }));
vi.mock('@/components/orders/OrderFilters', () => ({ OrderFilters: () => null }));
vi.mock('@/components/orders/BatchExportDialog', () => ({ BatchExportDialog: () => null }));

import { OrdersPage } from '@/pages/OrdersPage';

const pedido = {
  id: 'ord-1',
  order_number: '2026-0001',
  status: 'enviado_gestor',
  total: 10,
  created_at: '2026-01-01T00:00:00Z',
};

describe('OrdersPage — duplicar pedido', () => {
  beforeEach(() => {
    mocks.navigate.mockClear();
    mocks.duplicateOrder.mockReset();
    mocks.useOrdersList.mockReturnValue({
      data: { data: [pedido], count: 1 },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
  });

  it('duplica pelo card e abre o pedido novo', async () => {
    mocks.duplicateOrder.mockResolvedValue({ id: 'ord-2', order_number: '2026-0002' });

    render(<OrdersPage />);
    fireEvent.click(screen.getByLabelText('Duplicar pedido #2026-0001'));

    await waitFor(() => expect(mocks.duplicateOrder).toHaveBeenCalledWith('ord-1'));
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('/pedidos/ord-2'));
  });

  it('falha na duplicação não navega e libera o botão', async () => {
    mocks.duplicateOrder.mockResolvedValue(null);

    render(<OrdersPage />);
    fireEvent.click(screen.getByLabelText('Duplicar pedido #2026-0001'));

    await waitFor(() => expect(mocks.duplicateOrder).toHaveBeenCalledTimes(1));
    expect(mocks.navigate).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.getByLabelText('Duplicar pedido #2026-0001').hasAttribute('disabled')).toBe(
        false,
      ),
    );
  });
});
