import { describe, expect, it } from "vitest";
import { resumirPrevisoes, type PrevisaoDeEstoque } from "@/services/sicoob/futureStockService";

function previsao(over: Partial<PrevisaoDeEstoque>): PrevisaoDeEstoque {
  return {
    id: "1", product_id: "p", product_name: "Caneca", product_sku: "SKU",
    variant_id: null, color_name: null, variant_sku: null,
    expected_quantity: 100, expected_date: "2027-01-10", order_date: null,
    source: "purchase_order", source_reference: null, status: "pending",
    supplier_name: null, notes: null, created_at: "2026-12-20T00:00:00Z",
    ...over,
  };
}

describe("resumirPrevisoes", () => {
  const hoje = new Date("2026-12-24T12:00:00Z");

  it("soma apenas previsões abertas", () => {
    const resumo = resumirPrevisoes([
      previsao({ expected_quantity: 100 }),
      previsao({ id: "2", expected_quantity: 50, status: "completed" }),
      previsao({ id: "3", expected_quantity: 30, status: "cancelled" }),
    ], hoje);
    expect(resumo.quantidade).toBe(100);
  });

  it("aponta a próxima data futura mais próxima", () => {
    const resumo = resumirPrevisoes([
      previsao({ expected_date: "2027-03-01" }),
      previsao({ id: "2", expected_date: "2027-01-05" }),
    ], hoje);
    expect(resumo.proximaData).toBe("2027-01-05");
  });

  it("separa o que já venceu como atrasado em vez de esconder", () => {
    const resumo = resumirPrevisoes([
      previsao({ expected_quantity: 40, expected_date: "2026-12-01" }),
      previsao({ id: "2", expected_quantity: 60, expected_date: "2027-02-01" }),
    ], hoje);
    expect(resumo.quantidadeAtrasada).toBe(40);
    expect(resumo.proximaData).toBe("2027-02-01");
  });

  it("devolve vazio quando só há previsão encerrada", () => {
    const resumo = resumirPrevisoes([previsao({ status: "completed" })], hoje);
    expect(resumo).toEqual({ quantidade: 0, proximaData: null, quantidadeAtrasada: 0 });
  });
});
