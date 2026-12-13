import { describe, expect, it } from "vitest";
import { reconcileDiff, type BudgetReconcileRow } from "@/services/sicoob/paBudgetCloseService";

function linha(over: Partial<BudgetReconcileRow> = {}): BudgetReconcileRow {
  return {
    paBudgetId: "00000000-0000-0000-0000-000000000000",
    planejado: 1000,
    reservadoAgregado: 100,
    reservadoLivro: 100,
    comprometidoAgregado: 200,
    comprometidoLivro: 200,
    consumidoAgregado: 300,
    consumidoLivro: 300,
    divergente: false,
    ...over,
  };
}

describe("reconcileDiff", () => {
  it("verba conciliada nao lista divergencia", () => {
    expect(reconcileDiff(linha())).toEqual([]);
  });

  it("aponta qual estado divergiu e em quanto", () => {
    const diferencas = reconcileDiff(
      linha({ comprometidoAgregado: 250, comprometidoLivro: 200, divergente: true }),
    );
    expect(diferencas).toHaveLength(1);
    expect(diferencas[0]).toMatchObject({
      estado: "comprometido",
      agregado: 250,
      livro: 200,
      diferenca: 50,
    });
  });

  it("diferenca negativa aparece com sinal", () => {
    const [diferenca] = reconcileDiff(
      linha({ consumidoAgregado: 280, consumidoLivro: 300, divergente: true }),
    );
    expect(diferenca?.estado).toBe("consumido");
    expect(diferenca?.diferenca).toBe(-20);
  });

  it("residuo de ponto flutuante nao conta como divergencia", () => {
    const diferencas = reconcileDiff(
      linha({ reservadoAgregado: 0.1 + 0.2, reservadoLivro: 0.3 }),
    );
    expect(diferencas).toEqual([]);
  });
});
