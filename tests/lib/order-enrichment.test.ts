import { describe, expect, it } from "vitest";
import {
  chavesDesconhecidas,
  complementoVisivel,
  resumoDoComplemento,
  validarComplemento,
} from "@/lib/sicoob/orderEnrichment";

describe("validarComplemento", () => {
  it("recusa o que nao e objeto", () => {
    expect(validarComplemento(null).ok).toBe(false);
    expect(validarComplemento([1, 2]).ok).toBe(false);
    expect(validarComplemento("texto").ok).toBe(false);
  });

  it("recusa objeto vazio", () => {
    const r = validarComplemento({});
    expect(r.ok).toBe(false);
    expect(r.problemas[0]).toContain("vazio");
  });

  it("recusa campo protegido pelo fluxo comercial", () => {
    const r = validarComplemento({ status: "aprovado", prazo_confirmado: "2027-01-10" });
    expect(r.ok).toBe(false);
    expect(r.problemas[0]).toContain("status");
  });

  it("aceita os campos do catalogo com tipo certo", () => {
    const r = validarComplemento({
      prazo_confirmado: "2027-01-10",
      codigo_fornecedor: "FOR-991",
    });
    expect(r.ok).toBe(true);
    expect(r.aceitos).toEqual({ prazo_confirmado: "2027-01-10", codigo_fornecedor: "FOR-991" });
  });

  it("recusa data fora do formato", () => {
    const r = validarComplemento({ prazo_confirmado: "10/01/2027" });
    expect(r.ok).toBe(false);
    expect(r.problemas[0]).toContain("AAAA-MM-DD");
  });

  it("recusa data impossivel mesmo com formato certo", () => {
    expect(validarComplemento({ prazo_confirmado: "2027-02-30" }).ok).toBe(false);
  });

  it("recusa rastreio que nao e url", () => {
    expect(validarComplemento({ rastreio_previsto: "abc" }).ok).toBe(false);
  });

  it("aceita chave desconhecida como texto", () => {
    const r = validarComplemento({ campo_novo: "valor" });
    expect(r.ok).toBe(true);
    expect(r.aceitos.campo_novo).toBe("valor");
  });

  it("ignora campo nulo ou vazio", () => {
    const r = validarComplemento({ prazo_confirmado: "2027-01-10", codigo_fornecedor: "" });
    expect(r.ok).toBe(true);
    expect(r.aceitos).toEqual({ prazo_confirmado: "2027-01-10" });
  });
});

describe("leitura do complemento gravado", () => {
  it("mostra so o catalogo, na ordem dele", () => {
    const linhas = complementoVisivel({ codigo_fornecedor: "X", prazo_confirmado: "2027-01-10" });
    expect(linhas.map((l) => l.chave)).toEqual(["prazo_confirmado", "codigo_fornecedor"]);
  });

  it("lista chaves fora do catalogo", () => {
    expect(chavesDesconhecidas({ novo: 1, prazo_confirmado: "2027-01-10" })).toEqual(["novo"]);
  });

  it("resume vazio e preenchido", () => {
    expect(resumoDoComplemento({})).toContain("sem complemento");
    expect(resumoDoComplemento({ prazo_confirmado: "2027-01-10" })).toContain("Prazo confirmado");
  });
});
