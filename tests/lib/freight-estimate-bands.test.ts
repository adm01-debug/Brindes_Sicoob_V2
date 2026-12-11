// PLB-09: a tabela de referencia de frete e configuravel em
// system_settings.freight_table. Estes testes travam (a) a tabela configurada
// vencendo a interna e (b) o fallback quando nao ha configuracao valida.
import { describe, expect, it } from "vitest";
import { baseFreightPrice, estimateFreight } from "@/lib/freight-estimate";
import { DEFAULT_FREIGHT_TABLE, parseFreightTable } from "@/hooks/useFreightTable";

describe("PLB-09 - tabela de frete configuravel", () => {
  it("usa a tabela configurada em vez da interna", () => {
    const bands = [
      { maxKg: 5, price: 10 },
      { maxKg: Number.POSITIVE_INFINITY, price: 20 },
    ];
    expect(baseFreightPrice("transportadora", 3, bands)).toBe(10);
    expect(baseFreightPrice("transportadora", 50, bands)).toBe(20);
  });

  it("sem tabela configurada mantem a referencia interna", () => {
    expect(baseFreightPrice("pac", 10)).toBe(35);
    expect(baseFreightPrice("pac", 10, [])).toBe(35);
    expect(baseFreightPrice("pac", 10, undefined)).toBe(35);
  });

  it("aplica o preco configurado no total e por kit", () => {
    const bands = [
      { maxKg: 10, price: 40 },
      { maxKg: Number.POSITIVE_INFINITY, price: 60 },
    ];
    const quote = estimateFreight({
      method: "pac",
      totalWeightKg: 10,
      quantity: 4,
      uf: "SP",
      bands,
    });
    expect(quote.total).toBe(40);
    expect(quote.perUnit).toBe(10);
    expect(quote.assumedReference).toBe(false);
  });

  it("o fator da UF continua aplicado por cima da tabela configurada", () => {
    const bands = [{ maxKg: Number.POSITIVE_INFINITY, price: 100 }];
    const sp = estimateFreight({ method: "sedex", totalWeightKg: 1, quantity: 1, uf: "SP", bands });
    const am = estimateFreight({ method: "sedex", totalWeightKg: 1, quantity: 1, uf: "AM", bands });
    expect(sp.total).toBe(100);
    expect(am.total).toBeGreaterThan(sp.total);
  });

  it("parseFreightTable aceita o json salvo e cai no default por modalidade invalida", () => {
    const salvo = parseFreightTable({
      transportadora: [{ maxKg: 5, price: 12 }, { maxKg: null, price: 30 }],
      pac: "invalido",
    });
    expect(salvo.transportadora).toHaveLength(2);
    expect(salvo.transportadora[1]?.maxKg).toBe(Number.POSITIVE_INFINITY);
    expect(salvo.pac).toEqual(DEFAULT_FREIGHT_TABLE.pac);
  });
});