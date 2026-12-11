/**
 * PLB-18: versao de arte por item de proposta — upload congela a
 * especificacao tecnica atual (quote_item_personalizations) em
 * spec_snapshot, listagem ordena por versao desc, review chama a RPC
 * review_art_attachment, e diffSpecSnapshot aponta o que mudou depois
 * do envio de cada versao.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
  storageUpload: vi.fn(),
  storageRemove: vi.fn(),
  createSignedUrl: vi.fn(),
  invoke: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: mocks.from,
    rpc: mocks.rpc,
    functions: { invoke: mocks.invoke },
    storage: {
      from: vi.fn(() => ({
        upload: mocks.storageUpload,
        remove: mocks.storageRemove,
        createSignedUrl: mocks.createSignedUrl,
      })),
    },
  },
}));

import {
  diffSpecSnapshot,
  fetchQuoteItemCurrentSpec,
  getArtVersionDownloadUrl,
  listQuoteItemArtVersions,
  reviewQuoteItemArtVersion,
  uploadQuoteItemArtVersion,
} from "@/services/quoteItemArtVersionService";

function specChain(result: { data: unknown; error: unknown }) {
  return {
    select: vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        maybeSingle: vi.fn().mockResolvedValue(result),
      }),
    }),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("listQuoteItemArtVersions", () => {
  it("busca pelo item e ordena por versao decrescente", async () => {
    const order = vi.fn().mockResolvedValue({ data: [{ id: "a-1", version_number: 2 }], error: null });
    const eq = vi.fn().mockReturnValue({ order });
    const select = vi.fn().mockReturnValue({ eq });
    mocks.from.mockReturnValue({ select });

    const result = await listQuoteItemArtVersions("item-1");

    expect(mocks.from).toHaveBeenCalledWith("art_file_attachments");
    expect(eq).toHaveBeenCalledWith("quote_item_id", "item-1");
    expect(order).toHaveBeenCalledWith("version_number", { ascending: false });
    expect(result).toEqual([{ id: "a-1", version_number: 2 }]);
  });

  it("propaga erro do banco", async () => {
    const order = vi.fn().mockResolvedValue({ data: null, error: new Error("falhou") });
    mocks.from.mockReturnValue({ select: () => ({ eq: () => ({ order }) }) });
    await expect(listQuoteItemArtVersions("item-1")).rejects.toThrow("falhou");
  });
});

describe("fetchQuoteItemCurrentSpec", () => {
  it("retorna a especificacao tecnica atual do item", async () => {
    const spec = { technique_id: "t1", technique_name: "Silk", colors_count: 2, positions_count: 1, area_cm2: 10, width_cm: 5, height_cm: 2 };
    mocks.from.mockReturnValue(specChain({ data: spec, error: null }));
    await expect(fetchQuoteItemCurrentSpec("item-1")).resolves.toEqual(spec);
  });

  it("retorna null quando o item nao tem personalizacao registrada", async () => {
    mocks.from.mockReturnValue(specChain({ data: null, error: null }));
    await expect(fetchQuoteItemCurrentSpec("item-1")).resolves.toBeNull();
  });
});

describe("uploadQuoteItemArtVersion", () => {
  it("rejeita extensao invalida antes de chamar a quarentena", async () => {
    const file = new File(["x"], "arte.txt", { type: "text/plain" });
    await expect(uploadQuoteItemArtVersion(file, { userId: "u1", quoteItemId: "item-1" })).rejects.toThrow(
      /validação de formato/,
    );
    expect(mocks.invoke).not.toHaveBeenCalled();
  });

  it("congela a especificacao atual em spec_snapshot ao enviar a arte", async () => {
    const spec = { technique_id: "t1", technique_name: "Silk", colors_count: 2, positions_count: 1, area_cm2: 10, width_cm: 5, height_cm: 2 };
    mocks.invoke.mockResolvedValueOnce({ data: { path: "verified/art/123-logo.ai" }, error: null });

    const insertedRow = { id: "att-1", quote_item_id: "item-1", version_number: 1, spec_snapshot: spec };
    const insert = vi.fn().mockReturnValue({
      select: () => ({ single: () => Promise.resolve({ data: insertedRow, error: null }) }),
    });
    mocks.from.mockImplementation((table: string) => {
      if (table === "quote_item_personalizations") return specChain({ data: spec, error: null });
      if (table === "art_file_attachments") return { insert };
      throw new Error(`tabela inesperada: ${table}`);
    });

    const file = new File(["conteudo"], "logo.ai", { type: "application/postscript" });
    const result = await uploadQuoteItemArtVersion(file, { userId: "u1", quoteItemId: "item-1" });

    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: "u1", quote_item_id: "item-1", spec_snapshot: spec }),
    );
    expect(result).toEqual(insertedRow);
  });

  it("remove o arquivo da quarentena quando o insert falha", async () => {
    mocks.invoke.mockResolvedValueOnce({ data: { path: "verified/art/123-logo.ai" }, error: null });
    const insert = vi.fn().mockReturnValue({
      select: () => ({ single: () => Promise.resolve({ data: null, error: new Error("insert falhou") }) }),
    });
    mocks.from.mockImplementation((table: string) => {
      if (table === "quote_item_personalizations") return specChain({ data: null, error: null });
      if (table === "art_file_attachments") return { insert };
      throw new Error(`tabela inesperada: ${table}`);
    });
    mocks.storageRemove.mockResolvedValue({ data: null, error: null });

    const file = new File(["conteudo"], "logo.ai", { type: "application/postscript" });
    await expect(uploadQuoteItemArtVersion(file, { userId: "u1", quoteItemId: "item-1" })).rejects.toThrow(
      "insert falhou",
    );
    expect(mocks.storageRemove).toHaveBeenCalledWith(["verified/art/123-logo.ai"]);
  });
});

describe("reviewQuoteItemArtVersion", () => {
  it("chama a RPC review_art_attachment com os parametros certos", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: { id: "att-1", status: "approved" }, error: null });
    const result = await reviewQuoteItemArtVersion("att-1", "approved", "ok");
    expect(mocks.rpc).toHaveBeenCalledWith("review_art_attachment", {
      p_attachment_id: "att-1",
      p_status: "approved",
      p_notes: "ok",
    });
    expect(result).toEqual({ id: "att-1", status: "approved" });
  });

  it("propaga erro de permissao da RPC", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: new Error("sem permissao") });
    await expect(reviewQuoteItemArtVersion("att-1", "rejected")).rejects.toThrow("sem permissao");
  });
});

describe("getArtVersionDownloadUrl", () => {
  it("gera link assinado de curta duracao", async () => {
    mocks.createSignedUrl.mockResolvedValueOnce({ data: { signedUrl: "https://x/signed" }, error: null });
    await expect(getArtVersionDownloadUrl("path/a.ai")).resolves.toBe("https://x/signed");
    expect(mocks.createSignedUrl).toHaveBeenCalledWith("path/a.ai", 60 * 5);
  });
});

describe("diffSpecSnapshot", () => {
  const current = { technique_id: "t1", technique_name: "Silk", colors_count: 2, positions_count: 1, area_cm2: 10, width_cm: 5, height_cm: 2 };

  it("retorna vazio sem snapshot ou sem spec atual", () => {
    expect(diffSpecSnapshot(null, current)).toEqual([]);
    expect(diffSpecSnapshot(current, null)).toEqual([]);
  });

  it("retorna vazio quando nada mudou", () => {
    expect(diffSpecSnapshot(current, current)).toEqual([]);
  });

  it("aponta os campos que mudaram desde a versao enviada", () => {
    const diff = diffSpecSnapshot({ ...current, colors_count: 1, area_cm2: 8 }, current);
    expect(diff).toEqual(
      expect.arrayContaining([
        { field: "colors_count", versioned: 1, current: 2 },
        { field: "area_cm2", versioned: 8, current: 10 },
      ]),
    );
    expect(diff).toHaveLength(2);
  });
});
