import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ClientOrdersHistory } from "@/hooks/useClientOrdersHistory";
import { useClientBI } from "@/hooks/bi/useClientBI";

const { useClientOrdersHistoryMock } = vi.hoisted(() => ({
  useClientOrdersHistoryMock: vi.fn(),
}));

vi.mock("@/hooks/useClientOrdersHistory", () => ({
  useClientOrdersHistory: useClientOrdersHistoryMock,
}));
// `useClientBI` tambem le itens de pedido para as categorias reais.
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }) }),
  },
}));

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
function wrapper({ children }: { children: ReactNode }) {
  return createElement(QueryClientProvider, { client: queryClient }, children);
}

describe("useClientBI — ausência de fallback sintético", () => {
  beforeEach(() => {
    useClientOrdersHistoryMock.mockReset();
  });

  it("retorna estado vazio quando não há histórico, sem popular números de demonstração", () => {
    useClientOrdersHistoryMock.mockReturnValue({ data: undefined, isLoading: false, isError: false });

    const { result } = renderHook(() => useClientBI("cliente-1"), { wrapper });

    expect(result.current).toMatchObject({
      isMock: false,
      hasData: false,
      isUnavailable: false,
      ltv: 0,
      avgTicket: 0,
      ordersCount: 0,
      topCategories: [],
      recentOrders: [],
      delta: { ltvDeltaPct: 0, avgTicketDeltaPct: 0, ordersCountDeltaPct: 0, hasPreviousData: false },
    });
  });

  it("preserva o estado de erro sem convertê-lo em um cliente fictício", () => {
    useClientOrdersHistoryMock.mockReturnValue({ data: undefined, isLoading: false, isError: true });

    const { result } = renderHook(() => useClientBI("cliente-1"), { wrapper });

    expect(result.current.isUnavailable).toBe(true);
    expect(result.current.hasData).toBe(false);
    expect(result.current.ltv).toBe(0);
    expect(result.current.recentOrders).toEqual([]);
  });

  it("usa os totais recebidos e não inventa categorias sem relação confirmada", () => {
    const data = {
      orders: [{ order_number: "PED-1", created_at: "2026-10-28T12:00:00.000Z", total: 750, status: "confirmado", notes: "Pedido real" }],
      ordersCount: 1,
      totalLtv: 750,
      avgTicket: 750,
      lastOrderAt: "2026-10-28T12:00:00.000Z",
    } as unknown as ClientOrdersHistory;
    useClientOrdersHistoryMock.mockReturnValue({ data, isLoading: false, isError: false });

    const { result } = renderHook(() => useClientBI("cliente-1"), { wrapper });

    expect(result.current).toMatchObject({ isMock: false, hasData: true, isUnavailable: false, ltv: 750, avgTicket: 750, ordersCount: 1 });
    expect(result.current.topCategories).toEqual([]);
    expect(result.current.recentOrders[0]).toMatchObject({ id: "PED-1", total: 750, productPreview: "Pedido real" });
  });
});
