/**
 * O caminho de dado real do BI de cliente não pode devolver categoria fictícia —
 * e, desde o ADM-34, também não pode deixar a categoria principal em branco
 * quando o cliente tem item de pedido.
 *
 * A UI que consome isso afirma "100% baseado em pedidos reais"
 * (ClientCategoryRadar) e `useClientsComparison.resolveTopCategory` usa
 * `bi.topCategories[0].category` como categoria principal do cliente — com o
 * mock no caminho real, todo cliente real tinha a MESMA categoria principal.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';

const { useClientOrdersHistory, ordersQuery, itemsQuery, from } = vi.hoisted(() => {
  const ordersQuery = { select: vi.fn(), eq: vi.fn() };
  ordersQuery.select.mockReturnValue(ordersQuery);
  ordersQuery.eq.mockResolvedValue({ data: [], error: null });
  const itemsQuery = { select: vi.fn(), in: vi.fn(), limit: vi.fn() };
  itemsQuery.select.mockReturnValue(itemsQuery);
  itemsQuery.in.mockReturnValue(itemsQuery);
  itemsQuery.limit.mockResolvedValue({ data: [], error: null });
  const from = vi.fn((table: string) => (table === 'orders' ? ordersQuery : itemsQuery));
  return { useClientOrdersHistory: vi.fn(), ordersQuery, itemsQuery, from };
});

vi.mock('@/hooks/useClientOrdersHistory', () => ({ useClientOrdersHistory }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from } }));

import * as React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { calculateTopCategories, getAvailableClientHistory, useClientBI } from '@/hooks/bi/useClientBI';
import { resolveBICategory } from '@/lib/bi/categoryResolver';
import { DEMO_CLIENT_ID } from '@/lib/bi/demoClient';
import { MOCK_CLIENT_STATS } from '@/lib/bi/mockData';

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function pedido(total: number, diasAtras: number) {
  return {
    id: `pedido-${diasAtras}`,
    order_number: `PED-${diasAtras}`,
    total,
    status: 'entregue',
    created_at: new Date(Date.now() - diasAtras * 86400000).toISOString(),
    notes: null,
  };
}

function historico(orders: ReturnType<typeof pedido>[]) {
  return {
    data: {
      ordersCount: orders.length,
      totalLtv: orders.reduce((s, o) => s + o.total, 0),
      avgTicket: orders.length ? orders.reduce((s, o) => s + o.total, 0) / orders.length : 0,
      lastOrderAt: orders[0]?.created_at ?? null,
      orders,
    },
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  };
}

function item(orderId: string, nome: string, quantity: number, unitPrice: number) {
  return { order_id: orderId, product_name: nome, quantity, unit_price: unitPrice };
}

describe('calculateTopCategories', () => {
  it('soma quantidade e receita por categoria real do catálogo BI', () => {
    const resultado = calculateTopCategories([
      item('a', 'Caneta metal gravada a laser', 500, 2.5),
      item('a', 'Caneta plástica', 1000, 0.8),
      item('b', 'Garrafa térmica 500ml', 100, 30),
    ]);

    expect(resultado).toEqual([
      { category: 'Garrafas e Squeezes', count: 100, revenue: 3000 },
      { category: 'Canetas Premium', count: 1500, revenue: 2050 },
    ]);
  });

  it('usa o mesmo rótulo de resolveBICategory, sem lista paralela', () => {
    const nome = 'Mochila executiva para notebook';
    expect(calculateTopCategories([item('a', nome, 1, 10)])[0].category).toBe(
      resolveBICategory(nome).label,
    );
  });

  it('item sem nome não vira categoria', () => {
    expect(calculateTopCategories([item('a', '   ', 10, 5), item('a', null as never, 1, 1)])).toEqual([]);
  });

  it('quantidade ou preço ausente conta como zero, não como NaN', () => {
    const resultado = calculateTopCategories([
      { order_id: 'a', product_name: 'Agenda 2027 capa dura', quantity: null, unit_price: null },
    ]);
    expect(resultado).toEqual([{ category: 'Agendas', count: 0, revenue: 0 }]);
  });
});

describe('useClientBI', () => {
  beforeEach(() => {
    useClientOrdersHistory.mockReset();
    ordersQuery.eq.mockReset().mockResolvedValue({ data: [], error: null });
    itemsQuery.limit.mockReset().mockResolvedValue({ data: [], error: null });
    from.mockClear();
  });

  it('não devolve categoria fictícia quando há pedido real', () => {
    useClientOrdersHistory.mockReturnValue(historico([pedido(3000, 10), pedido(2000, 40)]));

    const { result } = renderHook(() => useClientBI('cliente-real'), { wrapper });

    expect(result.current.isMock).toBe(false);
    expect(result.current.topCategories).toEqual([]);
    // A prova do defeito: antes, isto era igual ao mock para QUALQUER cliente.
    expect(result.current.topCategories).not.toEqual(MOCK_CLIENT_STATS.topCategories);
    expect(result.current.ltv).toBe(5000);
    expect(result.current.ordersCount).toBe(2);
  });

  it('preenche a categoria principal com os itens dos pedidos do cliente', async () => {
    useClientOrdersHistory.mockReturnValue(historico([pedido(3000, 10), pedido(2000, 40)]));
    ordersQuery.eq.mockResolvedValue({
      data: [{ id: 'pedido-10' }, { id: 'pedido-40' }],
      error: null,
    });
    itemsQuery.limit.mockResolvedValue({
      data: [
        item('pedido-10', 'Caneta metal gravada a laser', 200, 3),
        item('pedido-10', 'Caneta plástica', 300, 1),
        item('pedido-40', 'Squeeze alumínio 600ml', 50, 20),
      ],
      error: null,
    });

    const { result } = renderHook(() => useClientBI('cliente-real'), { wrapper });

    await waitFor(() => expect(result.current.topCategories.length).toBe(2));

    expect(result.current.topCategories).toEqual([
      { category: 'Garrafas e Squeezes', count: 50, revenue: 1000 },
      { category: 'Canetas Premium', count: 500, revenue: 900 },
    ]);
    expect(itemsQuery.limit).toHaveBeenCalled();
    expect(ordersQuery.eq).toHaveBeenCalledWith('client_id', 'cliente-real');
  });

  it('cliente real sem pedido nao recebe o conjunto simulado, nem com flag', () => {
    // Antes, QUALQUER cliente com zero pedidos recebia MOCK_CLIENT_STATS — LTV,
    // ticket e "última compra" de outra empresa — com um selo pequeno de "Dados
    // simulados" ao lado dos números grandes. Rótulo não conserta número
    // inventado: o simulado agora é exclusivo do cliente de demonstração
    // (`isDemoClient`, que a própria `main` já usa em
    // `BusinessIntelligencePage`). Recuperado da branch de produção
    // `claude/fix-prod-cors-audit-261118-1034`.
    useClientOrdersHistory.mockReturnValue(
      historico([]),
    );

    const { result } = renderHook(() => useClientBI('cliente-sem-historico'), { wrapper });

    expect(result.current.isMock).toBe(false);
    expect(result.current.hasData).toBe(false);
    expect(result.current.isUnavailable).toBe(false);
    expect(result.current.ltv).toBe(0);
    expect(result.current.topCategories).toEqual([]);
    expect(result.current.topCategories).not.toEqual(MOCK_CLIENT_STATS.topCategories);
  });

  it('cliente de demonstracao continua recebendo o conjunto simulado', () => {
    useClientOrdersHistory.mockReturnValue({
      data: undefined, isLoading: false, isError: false, error: null, refetch: vi.fn(),
    });

    const { result } = renderHook(() => useClientBI(DEMO_CLIENT_ID), { wrapper });

    expect(result.current.isMock).toBe(true);
    expect(result.current.topCategories).toEqual(MOCK_CLIENT_STATS.topCategories);
  });

  it('falha de consulta e estado proprio, nao cliente sem compras', () => {
    // `isUnavailable` existe para a UI poder mostrar "—" em vez de R$ 0: zero
    // real e zero por falha de rede são coisas diferentes para o vendedor.
    useClientOrdersHistory.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('RLS negou'),
      refetch: vi.fn(),
    });

    const { result } = renderHook(() => useClientBI('cliente-com-falha'), { wrapper });

    expect(result.current.isUnavailable).toBe(true);
    expect(result.current.hasData).toBe(false);
    expect(result.current.isMock).toBe(false);
    expect(getAvailableClientHistory(result.current)).toBeNull();
  });
});