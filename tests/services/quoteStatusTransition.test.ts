import { beforeEach, describe, expect, it, vi } from "vitest";

const H = vi.hoisted(() => {
  const rpc = vi.fn();
  const single = vi.fn();
  const eq = vi.fn();
  const select = vi.fn();
  return { rpc, single, eq, select };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn(() => ({ select: H.select })),
    rpc: H.rpc,
  },
}));

import {
  QuoteVersionConflictError,
  approveQuoteWithPdfAtomically,
  detectVersionConflict,
  isQuoteVersionConflict,
  updateQuoteStatusAtomically,
} from "@/services/quoteStatusTransition";

describe("updateQuoteStatusAtomically", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    H.select.mockReturnValue({ eq: H.eq });
    H.eq.mockReturnValue({ single: H.single });
    H.single.mockResolvedValue({ data: { id: "quote-1", row_version: 7 }, error: null });
    H.rpc.mockResolvedValue({ data: [{ id: "quote-1", status: "sent", row_version: 8 }], error: null });
  });

  it("lê a versão atual e delega status e histórico à RPC atômica", async () => {
    await expect(updateQuoteStatusAtomically("quote-1", "sent", "Sincronização concluída"))
      .resolves.toEqual({ id: "quote-1", status: "sent", row_version: 8 });

    expect(H.rpc).toHaveBeenCalledWith("bulk_update_quote_status_atomic", {
      p_quote_ids: ["quote-1"],
      p_expected_row_versions: [7],
      p_status: "sent",
      p_notes: "Sincronização concluída",
    });
  });

  it("não trata uma resposta parcial como sucesso", async () => {
    H.rpc.mockResolvedValue({ data: [], error: null });

    await expect(updateQuoteStatusAtomically("quote-1", "pending"))
      .rejects.toThrow("não foi confirmada");
  });

  it("propaga conflito ou negação retornados pelo banco", async () => {
    const error = { code: "40001", message: "versão obsoleta" };
    H.rpc.mockResolvedValue({ data: null, error });

    await expect(updateQuoteStatusAtomically("quote-1", "pending"))
      .rejects.toEqual(error);
  });

  it("vincula o PDF e a aprovação na RPC específica", async () => {
    H.rpc.mockResolvedValue({
      data: [{ id: "quote-1", status: "approved", row_version: 8, approved_pdf_url: "https://arquivos.test/assinada.pdf" }],
      error: null,
    });

    await expect(approveQuoteWithPdfAtomically("quote-1", "https://arquivos.test/assinada.pdf"))
      .resolves.toMatchObject({ status: "approved", approved_pdf_url: "https://arquivos.test/assinada.pdf" });
    expect(H.rpc).toHaveBeenCalledWith("approve_quote_with_pdf_atomic", {
      p_quote_id: "quote-1",
      p_expected_quote_row_version: 7,
      p_approved_pdf_url: "https://arquivos.test/assinada.pdf",
      p_notes: null,
    });
  });

  // PLA-T033 — a tela olha a versão; não é só o servidor conferindo por ela.
  describe("versão observada pela tela (PLA-T033)", () => {
    it("aprova quando a tela e o banco estão na mesma versão", async () => {
      await expect(updateQuoteStatusAtomically("quote-1", "sent", undefined, { observedVersion: 7 }))
        .resolves.toMatchObject({ row_version: 8 });
      expect(H.rpc).toHaveBeenCalledTimes(1);
    });

    it("para antes da RPC quando a tela mostra uma versão que já mudou", async () => {
      await expect(updateQuoteStatusAtomically("quote-1", "sent", undefined, { observedVersion: 6 }))
        .rejects.toBeInstanceOf(QuoteVersionConflictError);
      expect(H.rpc).not.toHaveBeenCalled();
    });

    it("identifica o conflito por tipo, não por texto de erro", async () => {
      const erro = await updateQuoteStatusAtomically("quote-1", "sent", undefined, { observedVersion: 6 })
        .catch((e: unknown) => e);

      expect(isQuoteVersionConflict(erro)).toBe(true);
      expect(erro).toMatchObject({ expectedVersion: 6, currentVersion: 7, code: "QUOTE_VERSION_CONFLICT" });
      expect(isQuoteVersionConflict(new Error("outro erro"))).toBe(false);
    });

    it("impede aprovar o PDF sobre uma versão diferente da exibida", async () => {
      await expect(approveQuoteWithPdfAtomically("quote-1", "https://arquivos.test/x.pdf", undefined, { observedVersion: 3 }))
        .rejects.toBeInstanceOf(QuoteVersionConflictError);
      expect(H.rpc).not.toHaveBeenCalled();
    });

    it("sem versão observada mantém o comportamento antigo (quem só lê na hora)", async () => {
      await expect(updateQuoteStatusAtomically("quote-1", "sent")).resolves.toMatchObject({ row_version: 8 });
      expect(H.rpc).toHaveBeenCalledWith("bulk_update_quote_status_atomic", expect.objectContaining({
        p_expected_row_versions: [7],
      }));
    });

    it("detectVersionConflict só acusa quando as duas versões são conhecidas e divergem", () => {
      expect(detectVersionConflict(7, 7)).toBeNull();
      expect(detectVersionConflict(7, 8)).toMatchObject({ expectedVersion: 7, currentVersion: 8 });
      expect(detectVersionConflict(null, 8)).toBeNull();
      expect(detectVersionConflict(7, undefined)).toBeNull();
    });
  });
});
