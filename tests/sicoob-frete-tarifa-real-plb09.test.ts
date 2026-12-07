// PLB-09 / FE-111 / DOC-08: o frete do kit saia de uma tabela fixa sem nenhuma
// leitura de tarifa real. Estes testes travam (a) a cotacao pela tarifa do
// espelho e (b) o fallback declarado quando nao ha tarifa cadastrada.
import { describe, expect, it } from "vitest";
import {
  cotarPorTarifa,
  normalizarTabelaFrete,
  type TabelaFrete,
} from "@/lib/freight-estimate";

const TABELA: TabelaFrete = {
  faixas: [
    { peso_min_kg: 0, peso_max_kg: 5, valor: 30 },
    { peso_min_kg: 5.01, peso_max_kg: 20, valor: 55 },
    { peso_min_kg: 20.01, valor: 55, valor_por_kg: 2 },
  ],
  fator_uf: { SP: 1, AM: 1.7 },
  valor_minimo: 20,
};

describe("PLB-09 - frete por tarifa real da transportadora", () => {
  it("escolhe a faixa pelo peso do envio", () => {
    expect(cotarPorTarifa(TABELA, 3)?.total).toBe(30);
    expect(cotarPorTarifa(TABELA, 12)?.total).toBe(55);
  });

  it("aplica valor por quilo na faixa aberta", () => {
    expect(cotarPorTarifa(TABELA, 100)?.total).toBe(255);
  });

  it("aplica o fator da UF de destino", () => {
    expect(cotarPorTarifa(TABELA, 3, "AM")?.total).toBe(51);
    expect(cotarPorTarifa(TABELA, 3, "SP")?.total).toBe(30);
  });

  it("respeita o valor minimo da tabela", () => {
    const tabela: TabelaFrete = { valor_por_kg: 1, valor_minimo: 45 };
    expect(cotarPorTarifa(tabela, 10)?.total).toBe(45);
  });

  it("sem tarifa util devolve null em vez de inventar valor", () => {
    expect(normalizarTabelaFrete(null)).toBeNull();
    expect(normalizarTabelaFrete({})).toBeNull();
    expect(normalizarTabelaFrete("nao-e-json")).toBeNull();
    expect(cotarPorTarifa({ faixas: [{ valor: 0 }] }, 5)).toBeNull();
  });

  it("aceita a tarifa vinda como texto JSON", () => {
    const tabela = normalizarTabelaFrete(JSON.stringify({ valor_por_kg: 3 }));
    expect(tabela).not.toBeNull();
    expect(cotarPorTarifa(tabela as TabelaFrete, 10)?.total).toBe(30);
  });
});