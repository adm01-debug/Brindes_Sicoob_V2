import { describe, expect, it } from "vitest";
import {
  ehConflitoDeVersao,
  mensagemDeConflitoDeVersao,
  MENSAGEM_CONFLITO_PADRAO,
} from "@/lib/conflict-version-error";

describe("mensagemDeConflitoDeVersao", () => {
  it("devolve a frase da RPC quando o código é 40001", () => {
    expect(
      mensagemDeConflitoDeVersao({
        code: "40001",
        message: "O orçamento foi modificado. Recarregue antes de aprovar.",
      }),
    ).toBe("O orçamento foi modificado. Recarregue antes de aprovar.");
  });

  it("usa o texto padrão quando o conflito vem sem mensagem", () => {
    expect(mensagemDeConflitoDeVersao({ code: "40001", message: "  " })).toBe(
      MENSAGEM_CONFLITO_PADRAO,
    );
  });

  it("ignora erros que não são conflito de versão", () => {
    expect(mensagemDeConflitoDeVersao({ code: "42501", message: "negado" })).toBeNull();
    expect(mensagemDeConflitoDeVersao(new Error("rede"))).toBeNull();
    expect(mensagemDeConflitoDeVersao(null)).toBeNull();
  });

  it("ehConflitoDeVersao reconhece só o 40001", () => {
    expect(ehConflitoDeVersao({ code: "40001" })).toBe(true);
    expect(ehConflitoDeVersao({ code: "23505" })).toBe(false);
    expect(ehConflitoDeVersao(undefined)).toBe(false);
  });
});