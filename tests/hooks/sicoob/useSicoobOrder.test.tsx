// QA-01: `src/hooks/sicoob/useSicoobOrder.ts` estava em ~16% de cobertura —
// só a leitura do pedido tinha algum teste indireto; detalhes, atualização de
// status e a invalidação de cache de verba nunca eram exercitados.
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getOrderById: vi.fn(),
  getOrderItems: vi.fn(),
  getItemLogs: vi.fn(),
  updateOrderStatus: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@/services/sicoob/orderService", () => ({
  sicoobOrderService: {
    getOrderById: mocks.getOrderById,
    getOrderItems: mocks.getOrderItems,
    getItemLogs: mocks.getItemLogs,
    updateOrderStatus: mocks.updateOrderStatus,
  },
}));

vi.mock("sonner", () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));

import {
  useSicoobOrder,
  useSicoobOrderDetails,
  useUpdateSicoobOrderStatus,
} from "@/hooks/sicoob/useSicoobOrder";

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
    queryClient,
  };
}

describe("useSicoobOrder (QA-01)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("busca o pedido pelo id quando informado", async () => {
    mocks.getOrderById.mockResolvedValue({ id: "pedido-1" });
    const { wrapper } = createWrapper();

    const { result } = renderHook(() => useSicoobOrder("pedido-1"), { wrapper });

    await waitFor(() => expect(result.current.data).toEqual({ id: "pedido-1" }));
    expect(mocks.getOrderById).toHaveBeenCalledWith("pedido-1");
  });

  it("não busca o pedido sem id", () => {
    const { wrapper } = createWrapper();
    renderHook(() => useSicoobOrder(undefined), { wrapper });
    expect(mocks.getOrderById).not.toHaveBeenCalled();
  });

  it("busca itens e logs do pedido em paralelo", async () => {
    mocks.getOrderItems.mockResolvedValue([{ id: "item-1" }]);
    mocks.getItemLogs.mockResolvedValue([{ id: "log-1" }]);
    const { wrapper } = createWrapper();

    const { result } = renderHook(() => useSicoobOrderDetails("pedido-1"), { wrapper });

    await waitFor(() => expect(result.current.items).toEqual([{ id: "item-1" }]));
    await waitFor(() => expect(result.current.logs).toEqual([{ id: "log-1" }]));
    expect(mocks.getOrderItems).toHaveBeenCalledWith("pedido-1");
    expect(mocks.getItemLogs).toHaveBeenCalledWith("pedido-1");
  });

  it("atualiza o status e invalida o cache do pedido e da verba do PA", async () => {
    mocks.updateOrderStatus.mockResolvedValue(undefined);
    const { wrapper, queryClient } = createWrapper();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useUpdateSicoobOrderStatus(), { wrapper });

    result.current.mutate({ orderId: "pedido-1", status: "confirmed", currentStatus: "pending" });

    await waitFor(() => expect(mocks.updateOrderStatus).toHaveBeenCalledWith("pedido-1", "confirmed", "pending", undefined));
    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalled());

    const invalidatedKeys = invalidateSpy.mock.calls.map((c) => (c[0] as { queryKey: unknown[] }).queryKey[0]);
    expect(invalidatedKeys).toEqual(
      expect.arrayContaining(["sicoob_order", "sicoob_orders_list", "sicoob_order_history", "pa_budget"]),
    );
  });

  it("mostra erro quando a atualização de status falha", async () => {
    mocks.updateOrderStatus.mockRejectedValue(new Error("falha de rede"));
    const { wrapper } = createWrapper();

    const { result } = renderHook(() => useUpdateSicoobOrderStatus(), { wrapper });
    result.current.mutate({ orderId: "pedido-1", status: "confirmed" });

    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith(expect.stringContaining("falha de rede")));
  });
});
