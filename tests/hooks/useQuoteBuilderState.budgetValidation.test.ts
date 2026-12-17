import { describe, expect, it, vi, beforeEach } from "vitest";

import { validateBudgetForSubmission, validateMonthlyBudget } from "@/hooks/useQuoteBuilderState";

vi.mock("sonner", () => {
  const fn = vi.fn();
  return { toast: { success: fn, error: fn, warning: fn, info: fn } };
});

describe("validação de verba antes de enviar orçamento", () => {
  it("falha fechado quando a consulta da competência retorna erro", () => {
    expect(validateBudgetForSubmission(null, new Error("indisponível"))).toEqual({
      ok: false,
      message: "Não foi possível validar a verba do PA. Tente novamente antes de enviar.",
    });
  });

  it("falha fechado quando a competência não foi configurada", () => {
    expect(validateBudgetForSubmission(null, null)).toEqual({
      ok: false,
      message: "A verba desta competência ainda não foi configurada para o seu PA.",
    });
  });

  it("devolve a verba consultada quando o banco confirma a competência", () => {
    const budget = { verba_total: 10_000, verba_consumida: 2_000, limite_alcada: 5_000 };
    expect(validateBudgetForSubmission(budget, null)).toEqual({ ok: true, budget });
  });
});

describe("validateMonthlyBudget considera verba reservada e empenhada", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("recusa quando total cabe no consumido mas nao no disponivel real", () => {
    // planejada 10.000; reservada 6.000 + comprometida 2.000 + consumida 1.000 = 9.000 ocupada.
    // Sobram 1.000. Antes a checagem via so `verba_consumida` e aprovava ate 9.000.
    const budget = {
      verba_total: 10_000,
      verba_planejada: 10_000,
      verba_reservada: 6_000,
      verba_comprometida: 2_000,
      verba_consumida: 1_000,
    };
    expect(validateMonthlyBudget(5_000, budget)).toBe(false);
    expect(validateMonthlyBudget(1_000, budget)).toBe(true);
  });

  it("usa verba_planejada quando existe, e nao verba_total", () => {
    const budget = {
      verba_total: 10_000,
      verba_planejada: 4_000,
      verba_reservada: 0,
      verba_comprometida: 0,
      verba_consumida: 3_000,
    };
    expect(validateMonthlyBudget(2_000, budget)).toBe(false);
  });

  it("libera tudo quando a verba nao foi configurada", () => {
    const budget = { verba_total: 0, verba_consumida: null };
    expect(validateMonthlyBudget(50_000, budget)).toBe(true);
  });
});
