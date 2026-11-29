import { describe, expect, it } from "vitest";

import { computeTrend } from "@/hooks/bi/useIndustryTrends";

/**
 * ADM-40 — a tendência setorial tem de ser medida, não estimada.
 * Antes desta mudança o hook gravava `trend: null` fixo, porque o RPC só
 * devolvia o agregado da janela atual.
 */
describe("computeTrend — janela atual contra a anterior", () => {
  it("marca 'up' quando as unidades crescem acima da faixa morta", () => {
    expect(computeTrend(120, 100)).toEqual({ trend: "up", deltaPct: 20 });
  });

  it("marca 'down' quando as unidades caem além da faixa morta", () => {
    expect(computeTrend(60, 100)).toEqual({ trend: "down", deltaPct: -40 });
  });

  it("trata variação pequena como estável, em vez de inventar tendência", () => {
    expect(computeTrend(105, 100).trend).toBe("stable");
    expect(computeTrend(95, 100).trend).toBe("stable");
  });

  it("devolve null quando não há janela anterior para comparar", () => {
    expect(computeTrend(50, 0)).toEqual({ trend: null, deltaPct: null });
    expect(computeTrend(50, null)).toEqual({ trend: null, deltaPct: null });
    expect(computeTrend(50, undefined)).toEqual({ trend: null, deltaPct: null });
  });
});