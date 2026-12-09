/**
 * Regressao ADM-40: categoria sem base de comparacao era rotulada "estavel".
 * Sem receita na janela anterior, "estavel" e afirmacao sem dado.
 */
import { describe, expect, it } from "vitest";
import { categoryTrend } from "@/hooks/bi/useClientCategoryAffinity";

describe("categoryTrend", () => {
  it("nao afirma estabilidade quando nao ha janela anterior", () => {
    // RPC agregado, sem janela anterior: não se afirma tendência (null), nem "stable".
    expect(categoryTrend(null, 0, 500)).toBeNull();
    expect(categoryTrend(null, 0, 0)).toBeNull();
    expect(categoryTrend(0, 0, 0)).toBeNull();
    expect(categoryTrend(100, 0, 500)).toBe("up");
  });

  it("mantem os limiares de 15% quando ha base", () => {
    expect(categoryTrend(16, 100, 116)).toBe("up");
    expect(categoryTrend(-16, 100, 84)).toBe("down");
    expect(categoryTrend(5, 100, 105)).toBe("stable");
  });
});