// PLA-T095: as APIs privadas do catálogo (`commemorative-dates`, `materials-api`,
// `quote-price-attestation`) autenticavam o chamador mas não tinham teto de
// requisições. O catálogo é banco de terceiro (`doufsxqlfjyuvxuezpln`) consultado
// com service_role nosso: sem limite, um único usuário autenticado martelava a
// origem em nome do portal inteiro.
//
// Catraca de texto: o teto mora em `prepareAuthenticatedCatalogRequest`, de modo
// que toda API do catálogo o herde. Se alguém tirar o limite de lá, ou criar uma
// API nova do catálogo sem passar pelo porteiro, estes casos reprovam.
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const SHARED = "supabase/functions/_shared";
const catalogClient = readFileSync(`${SHARED}/catalog-client.ts`, "utf8");
const rateLimiter = readFileSync(`${SHARED}/rate-limiter.ts`, "utf8");

describe("rate-limiter compartilhado", () => {
  it("tem um limitador nomeado para o catálogo externo", () => {
    expect(rateLimiter).toMatch(/catalogo:\s*new RateLimiter\(/);
  });

  it("o teto do catálogo é por minuto e finito", () => {
    const bloco = rateLimiter.slice(rateLimiter.indexOf("catalogo: new RateLimiter("));
    expect(bloco).toMatch(/maxRequests:\s*(\d+)/);
    const max = Number(/maxRequests:\s*(\d+)/.exec(bloco)?.[1]);
    expect(max).toBeGreaterThan(0);
    expect(max).toBeLessThanOrEqual(600);
    expect(bloco).toMatch(/windowMs:\s*60 \* 1000/);
  });

  it("a resposta 429 aceita cabeçalhos extras, para o CORS chegar ao navegador", () => {
    expect(rateLimiter).toMatch(/extraHeaders:\s*Record<string, string>\s*=\s*\{\}/);
    expect(rateLimiter).toMatch(/\.\.\.extraHeaders,/);
  });
});

describe("porteiro das APIs do catálogo", () => {
  it("aplica o limitador do catálogo", () => {
    expect(catalogClient).toMatch(/applyRateLimit\(/);
    expect(catalogClient).toMatch(/rateLimiters\.catalogo/);
  });

  it("identifica pelo usuário autenticado, não pelo IP", () => {
    expect(catalogClient).toMatch(/\(\)\s*=>\s*authentication\.userId/);
  });

  it("devolve o 429 com os cabeçalhos de CORS da requisição", () => {
    const trecho = catalogClient.slice(catalogClient.indexOf("applyRateLimit("));
    expect(trecho).toMatch(/corsHeaders,/);
    expect(trecho).toMatch(/if \(limitado\)/);
  });

  it("barra antes de abrir cliente do catálogo (o teto vem antes do custo)", () => {
    const posLimite = catalogClient.indexOf("rateLimiters.catalogo");
    const posRetornoOk = catalogClient.indexOf("return { ok: true, corsHeaders, userId: authentication.userId");
    expect(posLimite).toBeGreaterThan(0);
    expect(posRetornoOk).toBeGreaterThan(posLimite);
  });
});

describe("cobertura: nenhuma API do catálogo escapa do porteiro", () => {
  /** Funções que falam com o catálogo externo via o contrato legado. */
  function consumidoresDoCatalogo() {
    const base = "supabase/functions";
    return readdirSync(base, { withFileTypes: true })
      .filter((e) => e.isDirectory() && e.name !== "_shared")
      .flatMap((e) => {
        const dir = join(base, e.name);
        return readdirSync(dir)
          .filter((f) => f.endsWith(".ts"))
          .map((f) => ({ fn: e.name, arquivo: join(dir, f), texto: readFileSync(join(dir, f), "utf8") }));
      })
      .filter((m) => m.texto.includes("createExternalCatalogClient"));
  }

  /**
   * Nem toda função do catálogo usa o mesmo porteiro, e isso é deliberado:
   * - `commemorative-dates`, `materials-api`, `quote-price-attestation` usam
   *   `prepareAuthenticatedCatalogRequest` (autenticado + teto por usuário);
   * - `categories-api` é pública de propósito e usa `runBotProtection`
   *   (60 req/60s por IP + bloqueio), ver `categories-api/index.ts:45-51`;
   * - `external-db-inspect` exige papel `dev` (`index.ts:25`);
   * - `expert-chat` usa `applyRateLimit(req, rateLimiters.ai, ...)`.
   * O invariante é: nenhuma delas abre o catálogo **sem nenhuma** barreira.
   */
  const BARREIRAS = [
    "prepareAuthenticatedCatalogRequest",
    "runBotProtection",
    "applyRateLimit",
    'requireRole: "dev"',
  ];

  it("toda função que abre o cliente legado do catálogo tem alguma barreira", () => {
    const semBarreira = consumidoresDoCatalogo()
      .filter((m) => !BARREIRAS.some((b) => m.texto.includes(b)))
      .map((m) => m.arquivo);
    expect(semBarreira).toEqual([]);
  });

  it("as três APIs privadas do catálogo seguem no porteiro autenticado", () => {
    const comPorteiro = consumidoresDoCatalogo()
      .filter((m) => m.texto.includes("prepareAuthenticatedCatalogRequest"))
      .map((m) => m.fn)
      .sort();
    expect(comPorteiro).toEqual(["commemorative-dates", "materials-api", "quote-price-attestation"]);
  });

  it("há pelo menos uma função do catálogo coberta (a catraca não é vazia)", () => {
    expect(consumidoresDoCatalogo().length).toBeGreaterThan(0);
  });
});
