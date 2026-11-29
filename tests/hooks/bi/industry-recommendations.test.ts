import { describe, expect, it } from "vitest";

import {
  matchRecommendation,
  pickRecommendation,
  rowToRecommendation,
} from "@/hooks/bi/useIndustryRecommendations";
import type { IndustryRecommendation } from "@/lib/bi/industryRecommendations";

/**
 * ADM-39 — a curadoria saiu da constante e passou a vir do banco.
 * O que precisa continuar valendo: o match por ramo/apelido e o fallback.
 */
const seguros: IndustryRecommendation = {
  ramo: "Seguros",
  aliases: ["seguradora", "corretora de seguros"],
  categories: ["Garrafas Premium"],
  rationale: "Itens premium duráveis.",
  suggestedProducts: [],
};
const geral: IndustryRecommendation = {
  ramo: "Geral",
  aliases: [],
  categories: ["Canetas"],
  rationale: "Universais.",
  suggestedProducts: [],
};

describe("matchRecommendation", () => {
  it("casa pelo nome do ramo, ignorando caixa e espaço", () => {
    expect(matchRecommendation([seguros], "  SEGUROS ")?.ramo).toBe("Seguros");
  });

  it("casa por apelido contido no texto do ramo", () => {
    expect(matchRecommendation([seguros], "Corretora de Seguros Ltda")?.ramo).toBe("Seguros");
  });

  it("devolve null quando nenhum ramo casa", () => {
    expect(matchRecommendation([seguros], "Padaria")).toBeNull();
    expect(matchRecommendation([seguros], null)).toBeNull();
    expect(matchRecommendation([seguros], "   ")).toBeNull();
  });
});

describe("pickRecommendation", () => {
  it("prefere a curadoria do ramo quando existe", () => {
    expect(pickRecommendation([seguros, geral], "seguradora").ramo).toBe("Seguros");
  });

  it("cai no registro 'Geral' quando o ramo não tem curadoria", () => {
    expect(pickRecommendation([seguros, geral], "Padaria").ramo).toBe("Geral");
  });
});

describe("rowToRecommendation", () => {
  it("ordena os produtos por posição e normaliza nulos", () => {
    const rec = rowToRecommendation({
      ramo: "Seguros",
      aliases: null,
      categories: null,
      rationale: null,
      is_fallback: false,
      industry_recommendation_products: [
        { name: "Agenda", category: null, price_from: null, price_to: null, reason: null, position: 2 },
        { name: "Caneta", category: "Canetas", price_from: 8, price_to: 25, reason: "Alta circulação", position: 1 },
      ],
    });
    expect(rec.suggestedProducts.map((p) => p.name)).toEqual(["Caneta", "Agenda"]);
    expect(rec.suggestedProducts[1]).toMatchObject({ category: "", priceFrom: 0, reason: "" });
    expect(rec.aliases).toEqual([]);
  });
});