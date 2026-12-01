/**
 * ADM-48: a lista de reposições precisava de "carregar mais" — antes o
 * componente pedia um teto fixo de 200 e não havia como ver o restante
 * do período. Estes testes cobrem a paginação acumulativa do hook.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

const invokeExternalDb = vi.fn();
const resolveProductImageRecords = vi.fn();

vi.mock("@/lib/external-db/bridge", () => ({
  invokeExternalDb: (...args: unknown[]) => invokeExternalDb(...args),
}));

vi.mock("@/lib/external-db/product-record-images", () => ({
  resolveProductImageRecords: (...args: unknown[]) => resolveProductImageRecords(...args),
}));

import { useReplenishmentsWithDetails } from "@/hooks/useReplenishments";

function produto(id: string) {
  // isReplenishment exige updated_at >= created_at + MIN_REPLENISHMENT_DELTA_MS
  const agora = new Date().toISOString();
  const criadoHa30Dias = new Date(Date.now() - 30 * 86_400_000).toISOString();
  return {
    id,
    sku: `SKU-${id}`,
    name: `Produto ${id}`,
    description: "desc",
    base_price: 10,
    image_url: null,
    category_id: "cat-1",
    supplier_id: "sup-1",
    supplier_code: "SUP",
    supplier_product_code: "SP",
    is_active: true,
    is_highlighted: false,
    stock_quantity: 50,
    min_quantity: 5,
    replenished_at: agora,
    created_at: criadoHa30Dias,
    updated_at: agora,
    expires_at: agora,
  };
}

/** Roteia por tabela: enrichReplenishments também chama categories/suppliers. */
function mockPaginas(paginas: Record<number, unknown[]>) {
  invokeExternalDb.mockImplementation(async (params: { table: string; offset?: number }) => {
    if (params.table === "categories") return { records: [{ id: "cat-1", name: "Categoria" }] };
    if (params.table === "suppliers") return { records: [{ id: "sup-1", name: "Fornecedor", code: "SUP" }] };
    return { records: paginas[params.offset ?? 0] ?? [] };
  });
}

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  invokeExternalDb.mockReset();
  resolveProductImageRecords.mockReset();
  resolveProductImageRecords.mockImplementation(async (records: unknown[]) =>
    (records as { id: string }[]).map(r => ({
      ...r,
      image_records: [],
    })),
  );
});

describe("useReplenishmentsWithDetails — paginação", () => {
  it("carrega mais uma página com offset e acumula sem duplicar", async () => {
    mockPaginas({ 0: [produto("1"), produto("2")], 2: [produto("2"), produto("3")] });

    const { result } = renderHook(
      () => useReplenishmentsWithDetails({ limit: 2 }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.data).toHaveLength(2));
    expect(invokeExternalDb).toHaveBeenCalledWith(
      expect.objectContaining({ table: "products", limit: 2, offset: 0 }),
    );

    await act(async () => {
      await result.current.loadMore();
    });

    await waitFor(() => expect(result.current.data).toHaveLength(3));
    expect(invokeExternalDb).toHaveBeenCalledWith(
      expect.objectContaining({ table: "products", limit: 2, offset: 2 }),
    );
    expect(result.current.data.map(i => i.replenishment_id)).toEqual(["1", "2", "3"]);
    expect(result.current.loadedCount).toBe(3);
  });

  it("sinaliza hasMore=false quando a página vem incompleta", async () => {
    mockPaginas({ 0: [produto("1")] });

    const { result } = renderHook(
      () => useReplenishmentsWithDetails({ limit: 5 }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.data).toHaveLength(1));
    expect(result.current.hasMore).toBe(false);
  });

  it("não busca página nova quando não há mais dados", async () => {
    mockPaginas({ 0: [produto("1")] });

    const { result } = renderHook(
      () => useReplenishmentsWithDetails({ limit: 50 }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.hasMore).toBe(false));
    const chamadas = invokeExternalDb.mock.calls.length;

    await act(async () => {
      await result.current.loadMore();
    });

    expect(invokeExternalDb.mock.calls.length).toBe(chamadas);
  });
});
