import { describe, expect, it } from "vitest";

import { deriveCategory } from "@/hooks/bi/useIndustryTrends";
import { resolveBICategory } from "@/lib/bi/categoryResolver";

/**
 * ADM-40 — a categoria do ranking setorial tem de ser a mesma do resto do BI.
 *
 * `useIndustryTrends` mantinha uma cópia local da lista de regex com rótulos
 * próprios ("Garrafas", "Canetas", "Eletrônicos"). O mesmo produto aparecia com
 * categorias diferentes conforme o painel, e item de vestuário caía em "Outros".
 * A categoria agora sai de `resolveBICategory`, fonte única do módulo.
 */
describe("deriveCategory — fonte única de categoria do BI", () => {
  it("devolve o mesmo rótulo de resolveBICategory", () => {
    const nomes = [
      "Garrafa térmica 500ml",
      "Caneta roller metálica",
      "Mochila executiva",
      "Agenda semanal",
      "Power bank 10.000mAh",
      "Bloco de notas adesivas",
      "Kit executivo",
      "Camiseta polo",
      "Produto sem categoria conhecida",
    ];
    for (const nome of nomes) {
      expect(deriveCategory(nome)).toBe(resolveBICategory(nome).label);
    }
  });

  it("classifica vestuário em vez de cair em Outros", () => {
    expect(deriveCategory("Camiseta polo")).toBe("Vestuário");
  });

  it("mantém Outros só para o que nenhuma regra reconhece", () => {
    expect(deriveCategory("Produto sem categoria conhecida")).toBe("Outros");
  });
});