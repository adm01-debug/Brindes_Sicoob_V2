import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  listOrderComments: vi.fn(),
  addOrderComment: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { getUser: mocks.getUser } },
}));

vi.mock("@/services/sicoob/orderService", () => ({
  sicoobOrderService: {
    listOrderComments: mocks.listOrderComments,
    addOrderComment: mocks.addOrderComment,
  },
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useSicoobOrderComments } from "@/hooks/sicoob/useSicoobOrderComments";

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

describe("useSicoobOrderComments (PLB-40)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({ data: { user: { id: "autor-1" } } });
    mocks.listOrderComments.mockResolvedValue({
      comments: [{ id: "c1", order_id: "pedido-1", content: "oi", is_internal: false }],
      count: 1,
    });
    mocks.addOrderComment.mockResolvedValue({ id: "c2", order_id: "pedido-1", content: "novo" });
  });

  it("busca comentários do sicoobOrderService quando há pedido", async () => {
    const { result } = renderHook(() => useSicoobOrderComments("pedido-1"), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.comments).toHaveLength(1));
    expect(mocks.listOrderComments).toHaveBeenCalledWith("pedido-1", {
      search: undefined,
      page: 1,
      pageSize: 15,
    });
  });

  it("não consulta sem id do pedido", () => {
    renderHook(() => useSicoobOrderComments(undefined), { wrapper: createWrapper() });
    expect(mocks.listOrderComments).not.toHaveBeenCalled();
  });

  it("envia o comentário com o autor autenticado e invalida o cache", async () => {
    const { result } = renderHook(() => useSicoobOrderComments("pedido-1"), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.addComment.mutateAsync({ content: "novo", isInternal: true });
    });

    expect(mocks.addOrderComment).toHaveBeenCalledWith("pedido-1", "autor-1", "novo", {
      isInternal: true,
      attachments: null,
    });
  });
});