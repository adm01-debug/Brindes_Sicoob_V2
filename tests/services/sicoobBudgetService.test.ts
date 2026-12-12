import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";

const mocks = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: mocks.from, rpc: mocks.rpc },
}));

import { sicoobBudgetService } from "@/services/sicoob/budgetService";

function makeChain(result: { data: unknown; error: Error | null }) {
  const chain: Record<string, unknown> = {};
  for (const method of ["select", "eq", "in", "order"]) {
    chain[method] = vi.fn().mockReturnValue(chain);
  }
  chain.maybeSingle = vi.fn().mockResolvedValue(result);
  chain.then = (resolve: (value: typeof result) => unknown) => Promise.resolve(result).then(resolve);
  return chain;
}

beforeEach(() => {
  mocks.from.mockReset();
  mocks.rpc.mockReset();
});

describe("sicoobBudgetService.getBudgets", () => {
  it("resolve os PAs da cooperativa antes de filtrar as verbas", async () => {
    const paChain = makeChain({ data: [{ id: "pa-1" }, { id: "pa-2" }], error: null });
    const budgetChain = makeChain({ data: [{ id: "verba-1", pa_id: "pa-1" }], error: null });
    mocks.from.mockImplementation((table: string) => table === "postos_atendimento" ? paChain : budgetChain);

    const result = await sicoobBudgetService.getBudgets({ cooperative_id: "coop-1" });

    expect(paChain.eq as Mock).toHaveBeenCalledWith("cooperativa_id", "coop-1");
    expect(budgetChain.in as Mock).toHaveBeenCalledWith("pa_id", ["pa-1", "pa-2"]);
    expect(result).toEqual([{ id: "verba-1", pa_id: "pa-1" }]);
  });

  it("retorna vazio sem consultar verbas quando a cooperativa não possui PA", async () => {
    const paChain = makeChain({ data: [], error: null });
    mocks.from.mockReturnValue(paChain);

    await expect(sicoobBudgetService.getBudgets({ cooperative_id: "coop-vazia" })).resolves.toEqual([]);

    expect(mocks.from).toHaveBeenCalledTimes(1);
    expect(mocks.from).toHaveBeenCalledWith("postos_atendimento");
  });

  it("mantém o filtro direto por PA", async () => {
    const budgetChain = makeChain({ data: [{ id: "verba-2", pa_id: "pa-9" }], error: null });
    mocks.from.mockReturnValue(budgetChain);

    await sicoobBudgetService.getBudgets({ pa_id: "pa-9" });

    expect(budgetChain.eq as Mock).toHaveBeenCalledWith("pa_id", "pa-9");
    expect(mocks.from).toHaveBeenCalledExactlyOnceWith("pa_budgets");
  });
});

describe("sicoobBudgetService por competência", () => {
  it("consulta uma única competência do PA", async () => {
    const chain = makeChain({ data: { id: "verba-maio" }, error: null });
    mocks.from.mockReturnValue(chain);

    await expect(sicoobBudgetService.getBudgetByPa("pa-1", { year: 2026, month: 5 }))
      .resolves.toEqual({ id: "verba-maio" });

    expect(chain.eq as Mock).toHaveBeenCalledWith("pa_id", "pa-1");
    expect(chain.eq as Mock).toHaveBeenCalledWith("ano", 2026);
    expect(chain.eq as Mock).toHaveBeenCalledWith("mes", 5);
  });
});

describe("sicoobBudgetService conciliação tripla", () => {
  it("apura o período pela view de conciliação", async () => {
    const chain = makeChain({ data: [{ order_id: "pedido-1", quitado: false }], error: null });
    mocks.from.mockReturnValue(chain);

    await expect(sicoobBudgetService.listSettlementAudit({ year: 2026, month: 5 }))
      .resolves.toEqual([{ order_id: "pedido-1", quitado: false }]);

    expect(mocks.from).toHaveBeenCalledWith("sicoob_order_settlement_audit");
    expect(chain.eq as Mock).toHaveBeenCalledWith("ano", 2026);
    expect(chain.eq as Mock).toHaveBeenCalledWith("mes", 5);
    expect(chain.order as Mock).toHaveBeenCalledWith("order_number", { ascending: true });
  });

  it("devolve lista vazia quando a view não retorna linhas", async () => {
    mocks.from.mockReturnValue(makeChain({ data: null, error: null }));

    await expect(sicoobBudgetService.listSettlementAudit({ year: 2026, month: 5 })).resolves.toEqual([]);
  });

  it("propaga erro da view de conciliação", async () => {
    mocks.from.mockReturnValue(makeChain({ data: null, error: new Error("view indisponível") }));

    await expect(sicoobBudgetService.listSettlementAudit({ year: 2026, month: 5 }))
      .rejects.toThrow("view indisponível");
  });

  it("lista os bloqueios de encerramento da competência", async () => {
    mocks.rpc.mockResolvedValue({ data: [{ motivo: "saldo_divergente" }], error: null });

    await expect(sicoobBudgetService.listCloseBlockers("pa-1", { year: 2026, month: 5 }))
      .resolves.toEqual([{ motivo: "saldo_divergente" }]);

    expect(mocks.rpc).toHaveBeenCalledWith("sicoob_budget_close_blockers", {
      p_pa_id: "pa-1",
      p_ano: 2026,
      p_mes: 5,
    });
  });

  it("devolve lista vazia quando não há bloqueios", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: null });

    await expect(sicoobBudgetService.listCloseBlockers("pa-1", { year: 2026, month: 5 })).resolves.toEqual([]);
  });

  it("propaga erro ao consultar bloqueios", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: new Error("rpc negada") });

    await expect(sicoobBudgetService.listCloseBlockers("pa-1", { year: 2026, month: 5 }))
      .rejects.toThrow("rpc negada");
  });
});
