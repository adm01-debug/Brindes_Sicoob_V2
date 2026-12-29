/**
 * Tarefa 223 (#207), item 2: o filtro salvo marcado como padrão precisa voltar
 * sozinho ao abrir a tela de pedidos — senão o gestor reaplica a mesma seleção
 * todo dia — e um link com filtro explícito manda mais que o padrão.
 */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('@/components/seo/PageSEO', () => ({ PageSEO: () => null }));

const mocks = vi.hoisted(() => ({
  orders: vi.fn(),
  stats: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ isVendedor: false, isAdmin: false, user: null }),
}));

vi.mock('@/services/sicoob/orderService', () => ({
  sicoobOrderService: {
    listOrders: (args?: { sla_status?: string }) => {
      mocks.orders(args);
      return Promise.resolve({ orders: [], total: 0, totalPages: 0 });
    },
    reorderOrder: vi.fn(),
  },
}));

vi.mock('@/services/sicoob/commonService', () => ({
  sicoobCommonService: {
    subscribeToOrders: () => () => {},
    listPostosAtendimento: () => Promise.resolve([]),
    listCooperativas: () => Promise.resolve([]),
  },
}));

import OrdersPage from '@/pages/sicoob/orders/OrdersPage';

const filtroPadrao = {
  id: 'f-1',
  name: 'Críticos do mês',
  createdAt: new Date().toISOString(),
  isDefault: true,
  filters: { searchTerm: '', statusFilter: 'pending', paFilter: 'all', singularFilter: 'all', slaFilter: 'critical' },
};

/** a tela também chama listOrders() sem filtro para as estatísticas gerais. */
function ultimoComArgumentos() {
  const comFiltro = mocks.orders.mock.calls.filter((c) => c[0]);
  return comFiltro.at(-1)?.[0] as { sla_status?: string } | undefined;
}

function renderPage(initialEntry = '/sicoob/pedidos') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <OrdersPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('pedidos — filtro salvo como padrão', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('reaplica sozinho o filtro padrão ao abrir a tela', async () => {
    localStorage.setItem('filters_sicoob_orders', JSON.stringify([filtroPadrao]));

    renderPage();

    await waitFor(() => {
      const ultimo = ultimoComArgumentos() as { sla_status?: string } | undefined;
      expect(ultimo?.sla_status).toBe('critical');
    });
  });

  it('link com filtro explícito não é atropelado pelo padrão', async () => {
    localStorage.setItem('filters_sicoob_orders', JSON.stringify([filtroPadrao]));

    renderPage('/sicoob/pedidos?sla=warning');

    await waitFor(() => expect(mocks.orders).toHaveBeenCalled());
    const filtros = mocks.orders.mock.calls.map((c) => (c[0] as { sla_status?: string } | undefined)?.sla_status);
    // o padrão é "critical": se ele tivesse sido aplicado, apareceria aqui
    expect(filtros).not.toContain('critical');
  });

  it('sem padrão salvo a tela abre sem filtro de SLA', async () => {
    renderPage();

    await waitFor(() => expect(mocks.orders).toHaveBeenCalled());
    const ultimo = ultimoComArgumentos() as { sla_status?: string } | undefined;
    expect(ultimo?.sla_status).toBe('all');
  });
});
