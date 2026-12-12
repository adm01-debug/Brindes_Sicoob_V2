import { describe, expect, it } from "vitest";
import { interpretarErroDeFuncao } from "@/lib/edge-function-error";

function erroComContexto(body: unknown, status: number) {
  return {
    name: "FunctionsHttpError",
    message: "Edge Function returned a non-2xx status code",
    context: new Response(JSON.stringify(body), { status }),
  };
}

describe("interpretarErroDeFuncao", () => {
  it("usa a mensagem que a edge escreveu no corpo", async () => {
    const erro = erroComContexto({ error: "Link expirado, revogado ou já respondido." }, 409);
    await expect(interpretarErroDeFuncao(erro, "Erro ao registrar")).resolves.toEqual({
      mensagem: "Link expirado, revogado ou já respondido.",
      status: 409,
    });
  });

  it("devolve o status junto para a tela decidir recarregar", async () => {
    const erro = erroComContexto(
      { error: "O orçamento foi modificado. Recarregue antes de aprovar." },
      409,
    );
    const interpretado = await interpretarErroDeFuncao(erro, "Erro");
    expect(interpretado.status).toBe(409);
  });

  it("cai no texto padrão quando o corpo não é JSON", async () => {
    const erro = {
      message: "Edge Function returned a non-2xx status code",
      context: new Response("<html>bad gateway</html>", { status: 502 }),
    };
    await expect(interpretarErroDeFuncao(erro, "Erro ao registrar")).resolves.toEqual({
      mensagem: "Erro ao registrar",
      status: 502,
    });
  });

  it("preserva erro sem contexto", async () => {
    await expect(
      interpretarErroDeFuncao(new Error("Falha de rede"), "Erro ao registrar"),
    ).resolves.toEqual({ mensagem: "Falha de rede", status: undefined });
  });

  it("usa o texto padrão para objeto vazio", async () => {
    await expect(interpretarErroDeFuncao(null, "Erro ao registrar")).resolves.toEqual({
      mensagem: "Erro ao registrar",
      status: undefined,
    });
  });
});