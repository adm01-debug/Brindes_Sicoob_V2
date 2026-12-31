import { describe, expect, it } from "vitest";
import { sugerirCorrecao } from "@/utils/search-suggestion";

const vocabulario = ["Caneca", "Garrafa Térmica", "Camisa Polo", "Sacola", "Guarda-Chuva"];

describe("sugerirCorrecao (PLB-03)", () => {
  it("traduz sinônimo aprovado para o termo do catálogo e preserva o digitado", () => {
    expect(sugerirCorrecao("canecas", vocabulario)).toEqual({
      original: "canecas",
      sugerido: "Caneca",
      motivo: "sinonimo",
    });
  });

  it("corrige erro de digitação para o termo mais próximo do catálogo", () => {
    expect(sugerirCorrecao("guardachuva", vocabulario)).toMatchObject({ motivo: "sinonimo" });
    expect(sugerirCorrecao("sacolla", vocabulario)).toEqual({
      original: "sacolla",
      sugerido: "Sacola",
      motivo: "grafia",
    });
  });

  it("não sugere quando o termo já existe no catálogo", () => {
    expect(sugerirCorrecao("Caneca", vocabulario)).toBeNull();
  });

  it("não sugere sinônimo para termo que não está no catálogo", () => {
    expect(sugerirCorrecao("camiseta", ["Sacola"])).toBeNull();
  });

  it("ignora acentos, caixa e espaço nas pontas", () => {
    expect(sugerirCorrecao("  GARRAFA TERMICA ", vocabulario)).toBeNull();
  });
});
