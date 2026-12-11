// QA-01: `src/hooks/sicoob/useSicoobBudget.ts` estava em 0% de cobertura
// (nenhum teste importava o hook, só os serviços que ele consome). É o hook
// que o dashboard de verba do PA usa para buscar o saldo — regredir aqui sem
// aviso quebra a tela em silêncio.
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getBudgetByPa: vi.fn(),
  profile: { pa_id: "pa-123" } as { pa_id?: string } | null,
}));

vi.mock("@/services/sicoob/budgetService", () => ({
  sicoobBudgetService: { getBudgetByPa: mocks.getBudgetByPa },
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ profile: mocks.profile }),
}));

import { useSicoobBudget } from "@/hooks/sicoob/useSicoobBudget";

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

describe("useSicoobBudget (QA-01)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.profile = { pa_id: "pa-123" };
  });

  it("consulta a verba do PA do perfil autenticado", async () => {
    mocks.getBudgetByPa.mockResolvedValue({ saldo: 1000 });

    const { result } = renderHook(() => useSicoobBudget(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.data).toEqual({ saldo: 1000 }));
    expect(mocks.getBudgetByPa).toHaveBeenCalledWith("pa-123");
  });

  it("não consulta a verba quando o perfil ainda não tem PA resolvido", () => {
    mocks.profile = null;

    renderHook(() => useSicoobBudget(), { wrapper: createWrapper() });

    expect(mocks.getBudgetByPa).not.toHaveBeenCalled();
  });
});
