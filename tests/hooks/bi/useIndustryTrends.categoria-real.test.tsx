/**
 * ADM-40 — o ranking setorial usa a categoria real do produto.
 *
 * A categoria era adivinhada pelo nome. "Caneca Inox" não casa com nenhuma regra
 * da heurística e caía em "Outros" mesmo pertencendo à categoria real
 * "Casa e Cozinha" — produtos de setores diferentes apareciam na mesma pilha.
 * Aqui se prova que a categoria do catálogo tem precedência e que a queda do
 * catálogo não apaga o ranking.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpc, fetchIndustryPeerIds, invokeExternalDb } = vi.hoisted(() => ({
  rpc: vi.fn(),
  fetchIndustryPeerIds: vi.fn(),
  invokeExternalDb: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
vi.mock("@/lib/crm-db", () => ({ fetchIndustryPeerIds }));
vi.mock("@/lib/external-db", () => ({ invokeExternalDb }));

import { useIndustryTrends } from "@/hooks/bi/useIndustryTrends";

function renderTrends() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderHook(() => useIndustryTrends("cooperativa"), {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  });
}

const LINHA = {
  product_id: "p-1",
  product_name: "Caneca Inox 300ml",
  unique_clients: 4,
  total_quantity: 40,
  total_revenue: 800,
  avg_unit_price: 20,
  previous_quantity: 20,
};

function catalogo(categorias: Map<string, string>) {
  invokeExternalDb.mockImplementation((opcoes: { table: string }) => {
    if (opcoes.table === "products") {
      return Promise.resolve({ records: [{ id: "p-1", category_id: "c-1", main_category_id: null }] });
    }
    return Promise.resolve({
      records: [...categorias].map(([id, name]) => ({ id, name })),
    });
  });
}

describe("useIndustryTrends — categoria real", () => {
  beforeEach(() => vi.clearAllMocks());

  it("usa a categoria do catálogo em vez de adivinhar pelo nome", async () => {
    fetchIndustryPeerIds.mockResolvedValue(["a", "b", "c", "d"]);
    rpc.mockResolvedValue({ data: [LINHA], error: null });
    catalogo(new Map([["c-1", "Casa e Cozinha"]]));

    const { result } = renderTrends();
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const trend = result.current.data?.trends[0];
    expect(trend?.category).toBe("Casa e Cozinha");
    // A variação continua medida: 40 contra 20 = +100%.
    expect(trend?.trend).toBe("up");
    expect(invokeExternalDb).toHaveBeenCalledWith(
      expect.objectContaining({ table: "categories", filters: { id: "in.(c-1)" } }),
    );
  });

  it("catálogo fora do ar não apaga o ranking — cai na heurística", async () => {
    fetchIndustryPeerIds.mockResolvedValue(["a", "b", "c", "d"]);
    rpc.mockResolvedValue({ data: [LINHA], error: null });
    invokeExternalDb.mockRejectedValue(new Error("bridge indisponível"));

    const { result } = renderTrends();
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data?.dataStatus).toBe("available");
    expect(result.current.data?.trends).toHaveLength(1);
    expect(result.current.data?.trends[0].category).toBeTruthy();
  });
});
