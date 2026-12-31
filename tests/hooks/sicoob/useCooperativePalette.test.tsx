// E408: paleta de tela por sistema de cooperativa (decisao do dono, 04/12/2026).
// Sicoob/Sicredi/Unimed = neutras + verde; Cresol = neutras + laranja. A cor vem do
// cadastro da central (sicoob_centrais.primary_color), nao de hardcode de tela.
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  cooperativaId: "coop-1" as string | null,
  centralId: "central-1" as string | null,
  row: null as Record<string, string> | null,
  rpc: vi.fn(),
  maybeSingle: vi.fn(),
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ cooperativaId: mocks.cooperativaId }),
}));

vi.mock("@/lib/logger", () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: () => mocks.maybeSingle(),
        }),
      }),
    }),
    rpc: () => mocks.rpc(),
  },
}));

import { useCooperativePalette } from "@/hooks/sicoob/useCooperativePalette";

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

const CRESOL = {
  sistema: "cresol",
  cor_base: "#F58220",
  brand_hsl: "30 91% 54%",
  brand_hover_hsl: "30 91% 44%",
  brand_active_hsl: "30 91% 34%",
  brand_foreground_hsl: "0 0% 100%",
};

const SICOOB = {
  sistema: "sicoob",
  cor_base: "#00AE9D",
  brand_hsl: "174 100% 34%",
  brand_hover_hsl: "174 100% 28%",
  brand_active_hsl: "174 100% 22%",
  brand_foreground_hsl: "0 0% 100%",
};

describe("useCooperativePalette (E408)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.documentElement.removeAttribute("style");
    mocks.cooperativaId = "coop-1";
    mocks.centralId = "central-1";
    mocks.row = CRESOL;
    mocks.maybeSingle.mockResolvedValue({ data: { central_id: "central-1" }, error: null });
    mocks.rpc.mockImplementation(async () => ({ data: [mocks.row], error: null }));
  });

  afterEach(() => {
    document.documentElement.removeAttribute("style");
  });

  it("Cresol aplica o laranja da cadastro da central nos tokens de marca", async () => {
    const { result } = renderHook(() => useCooperativePalette(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.palette).toEqual({ sistema: "cresol", corBase: "#F58220" }));

    const style = document.documentElement.style;
    expect(style.getPropertyValue("--brand")).toBe(CRESOL.brand_hsl);
    expect(style.getPropertyValue("--interactive")).toBe(CRESOL.brand_hsl);
    expect(style.getPropertyValue("--brand-foreground")).toBe(CRESOL.brand_foreground_hsl);
    expect(mocks.rpc).toHaveBeenCalled();
  });

  it("Sicoob/Sicredi/Unimed aplicam o verde do design system", async () => {
    mocks.row = SICOOB;
    const { result } = renderHook(() => useCooperativePalette(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.palette?.sistema).toBe("sicoob"));
    expect(document.documentElement.style.getPropertyValue("--brand")).toBe(SICOOB.brand_hsl);
  });

  it("sem central cadastrada nao toca no DOM", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: { central_id: null }, error: null });
    const { result } = renderHook(() => useCooperativePalette(), { wrapper: createWrapper() });

    await waitFor(() => expect(mocks.maybeSingle).toHaveBeenCalled());
    expect(result.current.palette).toBeNull();
    expect(document.documentElement.getAttribute("style")).toBeNull();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("central nao encontrada na RPC (array vazio) deixa o portal como esta", async () => {
    mocks.rpc.mockResolvedValue({ data: [], error: null });
    const { result } = renderHook(() => useCooperativePalette(), { wrapper: createWrapper() });

    await waitFor(() => expect(mocks.rpc).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 20));
    expect(result.current.palette).toBeNull();
    expect(document.documentElement.getAttribute("style")).toBeNull();
  });

  it("erro na RPC mantem a paleta do portal e expoe o erro", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "sem permissao" } });
    const { result } = renderHook(() => useCooperativePalette(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(document.documentElement.getAttribute("style")).toBeNull();
  });

  it("desmontar devolve os tokens do design system", async () => {
    const { result, unmount } = renderHook(() => useCooperativePalette(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.palette).not.toBeNull());
    expect(document.documentElement.style.getPropertyValue("--brand")).toBe(CRESOL.brand_hsl);
    unmount();
    expect(document.documentElement.style.getPropertyValue("--brand")).toBe("");
    expect(document.documentElement.style.getPropertyValue("--interactive")).toBe("");
    expect(document.documentElement.style.getPropertyValue("--brand-foreground")).toBe("");
  });
});
