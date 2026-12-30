import { describe, expect, it } from "vitest";
import { avaliarFichaDoProduto, rotularPecas } from "@/lib/sicoob/productTechnicalAnalysis";
import type { Product } from "@/types/product-catalog";

const BASE = {
  id: "p1",
  name: "Caneca Sicoob",
  price: 10,
  images: [],
  sku: "SKU1",
  stock: 5,
  colors: [],
  materials: ["Cerâmica"],
  minQuantity: 1,
  dimensions: { height_cm: 9, diameter_cm: 8, weight_g: 300, capacity_ml: 0 },
  packingType: "Caixa individual",
  allowsPersonalization: true,
  stockStatus: "in-stock" as const,
  featured: false,
  newArrival: false,
  onSale: false,
  isKit: false,
  category: { id: 1, name: "Canecas" },
  supplier: { id: 1, name: "Fornecedor" },
  tags: { publicoAlvo: [], datasComemorativas: [], endomarketing: [], ramo: [], nicho: [] },
} satisfies Product;

function produto(patch: Partial<Product>): Product {
  return { ...BASE, ...patch } as Product;
}

describe("avaliarFichaDoProduto", () => {
  it("ficha completa não precisa de análise", () => {
    const avaliacao = avaliarFichaDoProduto(produto({}));
    expect(avaliacao.faltantes).toEqual([]);
    expect(avaliacao.completa).toBe(true);
  });

  it("sem nenhuma dimensão acusa dimensões", () => {
    expect(avaliarFichaDoProduto(produto({ dimensions: undefined })).faltantes).toContain("dimensoes");
  });

  it("sem material acusa material", () => {
    expect(avaliarFichaDoProduto(produto({ materials: [] })).faltantes).toContain("material");
  });

  it("dimensão zerada conta como ausente", () => {
    const avaliacao = avaliarFichaDoProduto(produto({ dimensions: { height_cm: 0, width_cm: 0 } }));
    expect(avaliacao.faltantes).toContain("dimensoes");
  });

  it("faltando peça essencial não é 'apenas complementar'", () => {
    const avaliacao = avaliarFichaDoProduto(produto({ materials: [] }));
    expect(avaliacao.apenasComplementar).toBe(false);
  });

  it("faltando só detalhe complementar é 'apenas complementar'", () => {
    const avaliacao = avaliarFichaDoProduto(produto({ allowsPersonalization: null }));
    expect(avaliacao.faltantes).toEqual(["personalizacao"]);
    expect(avaliacao.apenasComplementar).toBe(true);
  });

  it("produto recipiente sem capacidade acusa capacidade", () => {
    const avaliacao = avaliarFichaDoProduto(
      produto({ packingType: "Garrafa", dimensions: { height_cm: 20, weight_g: 400, capacity_ml: null } }),
    );
    expect(avaliacao.faltantes).toContain("capacidade");
  });

  it("produto não-recipiente (capacidade zero) não é cobrado por capacidade", () => {
    const avaliacao = avaliarFichaDoProduto(
      produto({ dimensions: { height_cm: 20, weight_g: 400, capacity_ml: 0 } }),
    );
    expect(avaliacao.faltantes).not.toContain("capacidade");
    expect(avaliacao.faltantes).not.toContain("peso");
  });

  it("capacidade informada sem peso acusa peso", () => {
    const avaliacao = avaliarFichaDoProduto(
      produto({ dimensions: { height_cm: 20, capacity_ml: 500 } }),
    );
    expect(avaliacao.faltantes).toContain("peso");
  });

  it("sem tipo de embalagem acusa embalagem", () => {
    expect(avaliarFichaDoProduto(produto({ packingType: null })).faltantes).toContain("embalagem");
  });
});

describe("rotularPecas", () => {
  it("lista vazia vira 'ficha completa'", () => {
    expect(rotularPecas([])).toBe("ficha completa");
  });

  it("uma peça é só o nome", () => {
    expect(rotularPecas(["material"])).toBe("material");
  });

  it("duas peças viram enumeração natural", () => {
    expect(rotularPecas(["dimensoes", "material"])).toBe("dimensões e material");
  });

  it("três peças usam vírgula antes do 'e'", () => {
    expect(rotularPecas(["dimensoes", "material", "peso"])).toBe("dimensões, material e peso");
  });
});
