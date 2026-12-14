import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";

const mocks = vi.hoisted(() => ({ from: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: mocks.from },
}));

import { campaignService } from "@/services/sicoob/campaignService";

function makeChain(result: { data: unknown; error: Error | null }) {
  const chain: Record<string, unknown> = {};
  for (const method of ["select", "update", "eq", "is", "not", "order", "limit"]) {
    chain[method] = vi.fn().mockReturnValue(chain);
  }
  chain.then = (resolve: (value: typeof result) => unknown) => Promise.resolve(result).then(resolve);
  return chain;
}

beforeEach(() => {
  mocks.from.mockReset();
});

describe("campaignService — orcamentos vinculados (SIC-031)", () => {
  it("agrega a contagem de orcamentos por campanha em uma unica consulta", async () => {
    const chain = makeChain({
      data: [
        { id: "q1", campaign_id: "c1", total: 100 },
        { id: "q2", campaign_id: "c1", total: 50 },
        { id: "q3", campaign_id: "c2", total: 10 },
        { id: "q4", campaign_id: null },
      ],
      error: null,
    });
    mocks.from.mockReturnValue(chain);

    const counts = await campaignService.countQuotesByCampaign();

    expect(mocks.from).toHaveBeenCalledWith("quotes");
    expect(chain.not as Mock).toHaveBeenCalledWith("campaign_id", "is", null);
    expect(counts).toEqual({ c1: 2, c2: 1 });
  });

  it("lista os orcamentos da campanha do mais recente para o mais antigo", async () => {
    const chain = makeChain({ data: [{ id: "q1", campaign_id: "c1" }], error: null });
    mocks.from.mockReturnValue(chain);

    const quotes = await campaignService.listLinkedQuotes("c1");

    expect(chain.eq as Mock).toHaveBeenCalledWith("campaign_id", "c1");
    expect(chain.order as Mock).toHaveBeenCalledWith("created_at", { ascending: false });
    expect(quotes).toEqual([{ id: "q1", campaign_id: "c1" }]);
  });

  it("vincula o orcamento gravando campaign_id", async () => {
    const chain = makeChain({ data: null, error: null });
    mocks.from.mockReturnValue(chain);

    await campaignService.linkQuote("q1", "c1");

    expect(chain.update as Mock).toHaveBeenCalledWith({ campaign_id: "c1" });
    expect(chain.eq as Mock).toHaveBeenCalledWith("id", "q1");
  });

  it("desvincula o orcamento zerando campaign_id", async () => {
    const chain = makeChain({ data: null, error: null });
    mocks.from.mockReturnValue(chain);

    await campaignService.unlinkQuote("q1");

    expect(chain.update as Mock).toHaveBeenCalledWith({ campaign_id: null });
    expect(chain.eq as Mock).toHaveBeenCalledWith("id", "q1");
  });

  it("propaga o erro do banco ao vincular", async () => {
    const chain = makeChain({ data: null, error: new Error("permission denied") });
    mocks.from.mockReturnValue(chain);

    await expect(campaignService.linkQuote("q1", "c1")).rejects.toThrow("permission denied");
  });
});
