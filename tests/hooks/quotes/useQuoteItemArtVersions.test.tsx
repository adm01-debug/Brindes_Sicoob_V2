/**
 * PLB-18: o hook useQuoteItemArtVersions combina a lista de versoes com a
 * especificacao atual (para diff), expoe upload/review como mutations e
 * invalida ambos os caches quando qualquer um muda.
 */
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: vi.fn().mockReturnValue({ user: { id: "user-1" } }),
}));

const service = vi.hoisted(() => ({
  listQuoteItemArtVersions: vi.fn(),
  fetchQuoteItemCurrentSpec: vi.fn(),
  uploadQuoteItemArtVersion: vi.fn(),
  reviewQuoteItemArtVersion: vi.fn(),
  diffSpecSnapshot: vi.fn().mockReturnValue([]),
}));
vi.mock("@/services/quoteItemArtVersionService", () => service);

import { useQuoteItemArtVersions } from "@/hooks/quotes/useQuoteItemArtVersions";

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  vi.clearAllMocks();
  service.diffSpecSnapshot.mockReturnValue([]);
});

describe("useQuoteItemArtVersions", () => {
  it("carrega versoes e especificacao atual do item", async () => {
    service.listQuoteItemArtVersions.mockResolvedValue([{ id: "v1", version_number: 1 }]);
    service.fetchQuoteItemCurrentSpec.mockResolvedValue({ technique_id: "t1" });

    const { result } = renderHook(() => useQuoteItemArtVersions("item-1"), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.versions).toEqual([{ id: "v1", version_number: 1 }]);
    expect(result.current.currentSpec).toEqual({ technique_id: "t1" });
    expect(service.listQuoteItemArtVersions).toHaveBeenCalledWith("item-1");
  });

  it("nao consulta nada quando o item ainda nao existe", () => {
    renderHook(() => useQuoteItemArtVersions(undefined), { wrapper });
    expect(service.listQuoteItemArtVersions).not.toHaveBeenCalled();
    expect(service.fetchQuoteItemCurrentSpec).not.toHaveBeenCalled();
  });

  it("upload usa o usuario autenticado e invalida o cache ao concluir", async () => {
    service.listQuoteItemArtVersions.mockResolvedValue([]);
    service.fetchQuoteItemCurrentSpec.mockResolvedValue(null);
    service.uploadQuoteItemArtVersion.mockResolvedValue({ id: "v2" });

    const { result } = renderHook(() => useQuoteItemArtVersions("item-1"), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const file = new File(["x"], "logo.ai");
    await act(async () => {
      await result.current.upload(file);
    });

    expect(service.uploadQuoteItemArtVersion).toHaveBeenCalledWith(file, { userId: "user-1", quoteItemId: "item-1" });
    expect(service.listQuoteItemArtVersions).toHaveBeenCalledTimes(2);
  });

  it("review chama o service com status e notas e recarrega a lista", async () => {
    service.listQuoteItemArtVersions.mockResolvedValue([{ id: "v1" }]);
    service.fetchQuoteItemCurrentSpec.mockResolvedValue(null);
    service.reviewQuoteItemArtVersion.mockResolvedValue({ id: "v1", status: "approved" });

    const { result } = renderHook(() => useQuoteItemArtVersions("item-1"), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.review("v1", "approved", "ok");
    });

    expect(service.reviewQuoteItemArtVersion).toHaveBeenCalledWith("v1", "approved", "ok");
    expect(service.listQuoteItemArtVersions).toHaveBeenCalledTimes(2);
  });

  it("diffFor delega ao service com o snapshot da versao e a spec atual", async () => {
    const version = { id: "v1", spec_snapshot: { technique_id: "t2" } };
    service.listQuoteItemArtVersions.mockResolvedValue([version]);
    service.fetchQuoteItemCurrentSpec.mockResolvedValue({ technique_id: "t1" });
    service.diffSpecSnapshot.mockReturnValue([{ field: "technique_id", versioned: "t2", current: "t1" }]);

    const { result } = renderHook(() => useQuoteItemArtVersions("item-1"), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const diff = result.current.diffFor(version as never);
    expect(service.diffSpecSnapshot).toHaveBeenCalledWith(version.spec_snapshot, { technique_id: "t1" });
    expect(diff).toEqual([{ field: "technique_id", versioned: "t2", current: "t1" }]);
  });

  it("upload falha sem usuario autenticado", async () => {
    const { useAuth } = await import("@/contexts/AuthContext");
    (useAuth as ReturnType<typeof vi.fn>).mockReturnValue({ user: null });
    service.listQuoteItemArtVersions.mockResolvedValue([]);
    service.fetchQuoteItemCurrentSpec.mockResolvedValue(null);

    const { result } = renderHook(() => useQuoteItemArtVersions("item-1"), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await expect(result.current.upload(new File(["x"], "a.ai"))).rejects.toThrow(/login/i);
    expect(service.uploadQuoteItemArtVersion).not.toHaveBeenCalled();
  });
});
