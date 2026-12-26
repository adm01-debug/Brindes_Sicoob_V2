/**
 * ADM-51 (metade do lote) — quando um mockup do lote falha, o vendedor precisa
 * saber QUAL área falhou e por quê.
 *
 * Antes o erro ia só para o console e o resultado parecia completo. Pior no caso
 * de quota: o vendedor tentava de novo em todas as áreas, gastando as tentativas
 * restantes sem entender que o crédito acabou.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const { invoke, toastError } = vi.hoisted(() => ({ invoke: vi.fn(), toastError: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke } } }));
vi.mock("sonner", () => ({
  toast: { error: toastError, info: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));
vi.mock("@/lib/mockup-storage", () => ({
  uploadLogoToStorage: vi.fn(),
  downloadImageAsPdfFromUrl: vi.fn(),
}));
vi.mock("@/lib/private-storage", () => ({
  canonicalPrivateStorageValue: vi.fn((v) => v),
  resolvePrivateStorageUrlSafe: vi.fn(),
}));

import { generateMockupApi } from "@/hooks/mockup/mockupGenerationService";

function area(id, nome) {
  return {
    id,
    name: nome,
    positionX: 50,
    positionY: 50,
    logoWidth: 100,
    logoHeight: 100,
    logoPreview: "data:image/png;base64,AAA",
  };
}

const PARAMS = {
  product: { id: "p1", name: "Caneca", sku: "SKU-1" },
  technique: { id: "t1", name: "Serigrafia", code: "SER" },
  colors: 1,
  quantity: 100,
  areas: [area("a1", "Frente"), area("a2", "Costas")],
};

describe("lote de mockups — falhas visíveis", () => {
  beforeEach(() => vi.clearAllMocks());

  it("nomeia a área que falhou em vez de devolver sucesso silencioso", async () => {
    invoke
      .mockResolvedValueOnce({ data: { mockupUrl: "https://cdn/frente.png" }, error: null })
      .mockRejectedValueOnce(new Error("falha na area Costas"));

    const resultado = await generateMockupApi(PARAMS);

    expect(resultado.batchResults).toHaveLength(1);
    expect(toastError).toHaveBeenCalledTimes(1);
    const mensagem = String(toastError.mock.calls[0]?.[0] ?? "");
    expect(mensagem).toContain("Costas");
    expect(mensagem).not.toContain("Frente");
  });

  it("credito esgotado explica a causa em vez de erro generico por area", async () => {
    const erro = Object.assign(new Error("Edge Function returned a non-2xx status code"), {
      context: { status: 402, clone: () => ({ json: async () => ({ code: "credits_exhausted" }) }) },
    });
    invoke.mockRejectedValue(erro);

    await expect(generateMockupApi(PARAMS)).rejects.toThrow();

    const mensagem = String(toastError.mock.calls[0]?.[0] ?? "");
    expect(mensagem).toMatch(/cr[eé]dito/i);
    expect(mensagem).toContain("Frente");
    expect(mensagem).toContain("Costas");
  });

  it("todas as areas com sucesso nao gera alerta", async () => {
    invoke.mockResolvedValue({ data: { mockupUrl: "https://cdn/ok.png" }, error: null });

    const resultado = await generateMockupApi(PARAMS);

    expect(resultado.batchResults).toHaveLength(2);
    expect(toastError).not.toHaveBeenCalled();
  });
});