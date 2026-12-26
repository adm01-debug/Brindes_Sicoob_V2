import { createElement, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useRecommendationCriteria } from "@/hooks/useRecommendationCriteria";
import { recommendationCriteria, type CriteriaContext } from "@/lib/recommendation-criteria";

const mocks = vi.hoisted(() => ({ userId: "", rows: [] as Array<{ product_id: string | null; product_sku: string | null }> }));

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: mocks.userId } }) }));
vi.mock("@/integrations/supabase/client", () => {
  const builder = {
    select: () => builder,
    in: () => builder,
    then: (resolve: (value: unknown) => unknown) => resolve({ data: mocks.rows, error: null }),
  };
  return { supabase: { from: () => builder } };
});

const context: CriteriaContext = {
  reference: { id: "atual", price: 100, category_id: "cat-1" },
  purchasedIds: new Set(["comprado-id"]),
  purchasedSkus: new Set(["CAN-01"]),
};

const keys = (product: Parameters<typeof recommendationCriteria>[0], ctx: CriteriaContext = context) =>
  recommendationCriteria(product, ctx).map((criterion) => criterion.key);

describe("recommendationCriteria", () => {
  it("não exibe selo quando nenhum critério é atendido", () => {
    expect(keys({ id: "outro", sku: "X", price: 500, category_id: "cat-9" })).toEqual([]);
  });

  it("marca recompra por product_id ou por SKU", () => {
    expect(keys({ id: "comprado-id" })).toEqual(["recompra"]);
    expect(keys({ id: "outro", sku: "CAN-01" })).toEqual(["recompra"]);
  });

  it("aceita preço dentro de 20% do produto atual, inclusive no limite", () => {
    expect(keys({ id: "a", price: 80 })).toEqual(["preco"]);
    expect(keys({ id: "a", price: 120 })).toEqual(["preco"]);
    expect(keys({ id: "a", price: 120.01 })).toEqual([]);
    expect(keys({ id: "a", price: 0 })).toEqual([]);
  });

  it("compara categoria pelo id e ignora o preenchimento de produto sem categoria", () => {
    expect(keys({ id: "a", category_id: "cat-1" })).toEqual(["categoria"]);
    const semCategoria = { ...context, reference: { id: "atual", category_id: "0" } };
    expect(keys({ id: "a", category_id: "0" }, semCategoria)).toEqual([]);
  });
});

describe("useRecommendationCriteria", () => {
  it("não reaproveita a recompra de um usuário no login seguinte", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { refetchOnMount: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children);
    const products = [{ id: "p1" }];
    const labels = (result: { current: ReturnType<typeof useRecommendationCriteria> }) =>
      result.current.get("p1")?.map((criterion) => criterion.key);

    mocks.userId = "admin";
    mocks.rows = [{ product_id: "p1", product_sku: null }];
    const admin = renderHook(() => useRecommendationCriteria(products), { wrapper });
    await waitFor(() => expect(labels(admin.result)).toEqual(["recompra"]));
    admin.unmount();

    mocks.userId = "vendedor";
    mocks.rows = [];
    const seller = renderHook(() => useRecommendationCriteria(products), { wrapper });
    expect(labels(seller.result)).toEqual([]);
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(labels(seller.result)).toEqual([]);
  });
});
