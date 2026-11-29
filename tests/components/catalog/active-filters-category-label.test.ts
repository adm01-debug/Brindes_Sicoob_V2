/**
 * FE-021 — os chips de categoria ativa precisam mostrar o nome real da
 * categoria do banco. Antes vinha de `CATEGORIES` (mock de 12 itens fixos),
 * então categoria real com outro id ficava ativa e invisível na tela.
 */
import { describe, it, expect } from "vitest";
import { resolveCategoryLabel } from "@/components/catalog/CatalogActiveFilters";

const CATS = [
  { id: "uuid-1", name: "Canecas" },
  { id: "uuid-2", name: "Camisetas" },
];

describe("resolveCategoryLabel (FE-021)", () => {
  it("devolve o nome da categoria vinda do banco", () => {
    expect(resolveCategoryLabel("uuid-2", CATS)).toBe("Camisetas");
  });

  it("cobre categoria real fora da lista fixa de 12 do mock", () => {
    const extra = [...CATS, { id: "uuid-99", name: "Bonés" }];
    expect(resolveCategoryLabel("uuid-99", extra)).toBe("Bonés");
  });

  it("degrada para o id quando a categoria sumiu do banco", () => {
    expect(resolveCategoryLabel("uuid-orfao", CATS)).toBe("uuid-orfao");
  });

  it("degrada para o id quando a lista ainda está carregando", () => {
    expect(resolveCategoryLabel("uuid-1", [])).toBe("uuid-1");
  });
});