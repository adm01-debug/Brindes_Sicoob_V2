/**
 * ADM-51: 402/429 das edge functions de IA não eram traduzidos.
 */
import { describe, it, expect } from "vitest";
import { detectAiErrorCode, describeAiError, aiErrorMessage } from "@/lib/ai-error-copy";

function erroComContexto(status: number) {
  // Mesma forma do FunctionsHttpError do @supabase/functions-js.
  const erro = new Error("Edge Function returned a non-2xx status code") as Error & { context: Response };
  erro.name = "FunctionsHttpError";
  erro.context = new Response(null, { status });
  return erro;
}

describe("detectAiErrorCode", () => {
  it("lê o 402 do context do FunctionsHttpError", () => {
    expect(detectAiErrorCode(erroComContexto(402))).toBe("no-credits");
  });

  it("lê o 429 do context do FunctionsHttpError", () => {
    expect(detectAiErrorCode(erroComContexto(429))).toBe("rate-limited");
  });

  it("reconhece o código no corpo devolvido pela função", () => {
    expect(detectAiErrorCode({ message: "insufficient_credits" })).toBe("no-credits");
    expect(detectAiErrorCode({ message: "rate_limit_exceeded" })).toBe("rate-limited");
  });

  it("não classifica erro comum como quota", () => {
    expect(detectAiErrorCode(new Error("Nenhuma imagem retornada"))).toBeNull();
    expect(detectAiErrorCode(erroComContexto(500))).toBeNull();
  });
});

describe("describeAiError", () => {
  it("explica créditos esgotados e bloqueia repetição", () => {
    const copy = describeAiError(erroComContexto(402));
    expect(copy?.title).toBe("Sem créditos de IA");
    expect(copy?.blocksRetry).toBe(true);
    expect(copy?.description).toMatch(/administrador/i);
  });

  it("explica limite atingido", () => {
    expect(describeAiError(erroComContexto(429))?.title).toBe("Limite de IA atingido");
  });

  it("devolve null para erro que não é de quota", () => {
    expect(describeAiError(new Error("boom"))).toBeNull();
  });
});

describe("aiErrorMessage", () => {
  it("prefixa a tradução quando é erro de quota", () => {
    expect(aiErrorMessage(erroComContexto(402), "fallback")).toMatch(/^Sem créditos de IA: /);
  });

  it("mantém a mensagem original quando não é erro de quota", () => {
    expect(aiErrorMessage(new Error("falha de rede"), "fallback")).toBe("falha de rede");
  });

  it("usa o fallback quando não há mensagem", () => {
    expect(aiErrorMessage(null, "fallback")).toBe("fallback");
  });
});
