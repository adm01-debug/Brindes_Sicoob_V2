import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: (...args: unknown[]) => rpc(...args) },
}));

import {
  changeBudgetCompetence,
  loadBudgetCloseBlockers,
} from "@/services/sicoob/paBudgetCloseService";

describe("PLB-43 - competencia da verba do PA", () => {
  beforeEach(() => {
    rpc.mockReset();
  });

  it("trata a ausencia da conciliacao como banco sem a migration, nao como erro", async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { code: "PGRST202", message: "Could not find the function" },
    });

    await expect(loadBudgetCloseBlockers("pa-1", 2026, 12)).resolves.toEqual({
      blockers: [],
      conciliacaoAtiva: false,
    });
  });

  it("propaga erro real da conciliacao em vez de liberar o encerramento", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "42501", message: "permission denied" } });

    await expect(loadBudgetCloseBlockers("pa-1", 2026, 12)).rejects.toMatchObject({ code: "42501" });
  });

  it("nao envia a sobreposicao quando ela nao foi pedida (overload de 4 argumentos)", async () => {
    rpc.mockResolvedValue({ data: null, error: null });

    await changeBudgetCompetence({ paId: "pa-1", ano: 2026, mes: 12, fechar: true });

    expect(rpc).toHaveBeenCalledWith("pa_budget_close_competence", {
      p_pa_id: "pa-1",
      p_ano: 2026,
      p_mes: 12,
      p_fechar: true,
    });
  });

  it("envia a sobreposicao auditada quando o encerramento com divergencia e pedido", async () => {
    rpc.mockResolvedValue({ data: null, error: null });

    await changeBudgetCompetence({ paId: "pa-1", ano: 2026, mes: 12, fechar: true, ignorarDivergencias: true });

    expect(rpc).toHaveBeenCalledWith("pa_budget_close_competence", {
      p_pa_id: "pa-1",
      p_ano: 2026,
      p_mes: 12,
      p_fechar: true,
      p_ignorar_divergencias: true,
    });
  });

  it("reabre competencia sem sobreposicao", async () => {
    rpc.mockResolvedValue({ data: null, error: null });

    await changeBudgetCompetence({ paId: "pa-1", ano: 2026, mes: 12, fechar: false });

    expect(rpc).toHaveBeenCalledWith("pa_budget_close_competence", expect.objectContaining({ p_fechar: false }));
  });

  it("PLA-T088 - leva a justificativa da sobreposicao para a trilha de auditoria", async () => {
    rpc.mockResolvedValue({ data: null, error: null });

    await changeBudgetCompetence({
      paId: "pa-1",
      ano: 2026,
      mes: 12,
      fechar: true,
      ignorarDivergencias: true,
      motivo: "  NF 4471 reemitida, entra no próximo mês  ",
    });

    expect(rpc).toHaveBeenCalledWith("pa_budget_close_competence", {
      p_pa_id: "pa-1",
      p_ano: 2026,
      p_mes: 12,
      p_fechar: true,
      p_ignorar_divergencias: true,
      p_motivo: "NF 4471 reemitida, entra no próximo mês",
    });
  });

  it("PLA-T088 - nao envia justificativa vazia nem para reabertura", async () => {
    rpc.mockResolvedValue({ data: null, error: null });

    await changeBudgetCompetence({ paId: "pa-1", ano: 2026, mes: 12, fechar: false, motivo: "   " });

    expect(rpc).toHaveBeenCalledWith("pa_budget_close_competence", {
      p_pa_id: "pa-1",
      p_ano: 2026,
      p_mes: 12,
      p_fechar: false,
    });
  });
});
