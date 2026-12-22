/**
 * DOC-20 — a ficha de produto do /admin/cadastros/produtos/novo envia escrita
 * ao external-db-bridge, que responde 403 CATALOG_READ_ONLY para toda operacao
 * != select (index.ts:505). O erro chegava cru ao cooperado.
 */
import { describe, it, expect } from "vitest";
import { traduzirErroDeCadastro } from "@/hooks/useProductRegistration";

describe("DOC-20 mensagem de cadastro em catalogo somente leitura", () => {
  it("traduz CATALOG_READ_ONLY para orientacao de negocio", async () => {
    const erro = new Error(
      "Erro ao acessar banco externo | CATALOG_READ_ONLY | O catálogo externo permite somente consultas.",
    );
    const msg = await traduzirErroDeCadastro(erro);
    expect(msg).toContain("Promo Gifts V4");
    expect(msg).toContain("somente leitura");
    expect(msg).not.toContain("CATALOG_READ_ONLY");
    expect(msg).not.toContain("|");
  });

  it("preserva a mensagem original quando o erro nao e do catalogo", async () => {
    const msg = await traduzirErroDeCadastro(new Error("SKU já cadastrado"));
    expect(msg).toBe("SKU já cadastrado");
  });

  it("degrada para a mensagem padrao sem error", async () => {
    expect(await traduzirErroDeCadastro(undefined)).toBe("Erro ao cadastrar produto");
  });
});
