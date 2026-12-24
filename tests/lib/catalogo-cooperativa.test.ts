import { describe, expect, it } from "vitest";
import { aplicarCuradoria, type CuradoriaProduto } from "@/hooks/sicoob/useCatalogoCooperativa";

const produto = (id: string, price: number, name = id) => ({ id, price, name });

const linha = (produtoId: string, extra: Partial<CuradoriaProduto> = {}): CuradoriaProduto => ({
  id: `linha-${produtoId}`,
  cooperativa_id: "coop-1",
  produto_id: produtoId,
  produto_nome: null,
  preco_contratado: null,
  habilitado: true,
  quantidade_minima: null,
  observacao: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  ...extra,
});

const catalogo = [produto("p1", 10), produto("p2", 20), produto("p3", 30)];

describe("aplicarCuradoria (SIC-030)", () => {
  it("sem curadoria o catálogo fica intacto — nenhuma cooperativa muda ao aplicar", () => {
    expect(aplicarCuradoria(catalogo, [])).toEqual(catalogo);
  });

  it("aplica o preço contratado e mantém o preço de tabela de quem não tem linha", () => {
    const resultado = aplicarCuradoria(catalogo, [linha("p2", { preco_contratado: 17.5 })]);
    expect(resultado.map((p) => p.price)).toEqual([10, 17.5, 30]);
  });

  it("remove da vitrine o item bloqueado", () => {
    const resultado = aplicarCuradoria(catalogo, [linha("p3", { habilitado: false })]);
    expect(resultado.map((p) => p.id)).toEqual(["p1", "p2"]);
  });

  it("linha com preço nulo não zera o preço", () => {
    const resultado = aplicarCuradoria(catalogo, [linha("p1", { preco_contratado: null })]);
    expect(resultado[0]?.price).toBe(10);
  });
});
