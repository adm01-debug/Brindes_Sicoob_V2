import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Json } from "@/integrations/supabase/types";

const rpc = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: (...args: unknown[]) => rpc(...args) },
}));

const payload = {
  p_quote: { id: "q1" } as Json,
  p_items: [] as Json,
  p_quote_id: "q1",
  p_expected_row_version: 3,
  p_history: ["editado"] as Json,
};

describe("saveQuoteUpdate (SIC-051)", () => {
  beforeEach(() => {
    rpc.mockReset();
  });

  it("sem chave, salva pelo caminho anterior", async () => {
    const { saveQuoteUpdate } = await import("@/services/QuoteService");
    rpc.mockResolvedValueOnce({ data: { id: "q1" }, error: null });

    await saveQuoteUpdate(payload);

    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("save_quote_atomic_attested", payload);
  });

  it("com chave e RPC aplicada, usa o caminho idempotente", async () => {
    const { saveQuoteUpdate } = await import("@/services/QuoteService");
    rpc.mockResolvedValueOnce({ data: { id: "q1" }, error: null });

    await saveQuoteUpdate(payload, "chave-1");

    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("update_quote_atomic_idempotent_attested", {
      ...payload,
      p_idempotency_key: "chave-1",
    });
  });

  it("com chave e funcao ausente no banco, nao perde a edicao", async () => {
    const { saveQuoteUpdate } = await import("@/services/QuoteService");
    rpc
      .mockResolvedValueOnce({ data: null, error: { code: "PGRST202", message: "not found" } })
      .mockResolvedValueOnce({ data: { id: "q1" }, error: null });

    const result = await saveQuoteUpdate(payload, "chave-1");

    expect(rpc).toHaveBeenNthCalledWith(2, "save_quote_atomic_attested", payload);
    expect(result).toEqual({ data: { id: "q1" }, error: null });
  });

  it("erro real do servidor nao vira fallback", async () => {
    const { saveQuoteUpdate } = await import("@/services/QuoteService");
    rpc.mockResolvedValueOnce({ data: null, error: { code: "40001", message: "conflito" } });

    const result = await saveQuoteUpdate(payload, "chave-1");

    expect(rpc).toHaveBeenCalledTimes(1);
    expect(result.error).toEqual({ code: "40001", message: "conflito" });
  });
});