import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { RateLimiter } from "../../supabase/functions/_shared/rate-limiter.ts";

/**
 * Medido em 02/12/2026: `mcp-keys-issue`, `mcp-keys-revoke`, `mcp-keys-update` e
 * `secrets-manager` gravavam em `admin_audit_log` com service_role ANTES de
 * devolver 401 — registrar a tentativa falha é boa prática, e o comentário de
 * `secrets-manager/index.ts` diz que é de propósito ("Service-role client
 * iniciado cedo p/ permitir auditoria mesmo em falhas de auth").
 *
 * O problema era outro: nenhuma das quatro tinha referência alguma a rate
 * limit. Quem não tem credencial podia inserir linha de auditoria à vontade e
 * poluir justamente a tabela usada para perícia.
 *
 * Este arquivo trava a ORDEM: o teto vem antes da primeira escrita.
 */

const FUNCOES = [
  { nome: "mcp-keys-issue", limiter: "mcpKeysIssueLimiter", auditoria: "auditFailure" },
  { nome: "mcp-keys-revoke", limiter: "mcpKeysRevokeLimiter", auditoria: "auditFailure" },
  { nome: "mcp-keys-update", limiter: "mcpKeysUpdateLimiter", auditoria: "auditFailure" },
  { nome: "secrets-manager", limiter: "secretsManagerLimiter", auditoria: "auditDenied" },
] as const;

describe.each(FUNCOES)("$nome: teto antes da auditoria", ({ nome, limiter, auditoria }) => {
  const fonte = readFileSync(`supabase/functions/${nome}/index.ts`, "utf8");

  it("importa e declara o próprio limitador", () => {
    expect(fonte).toContain('from "../_shared/rate-limiter.ts"');
    expect(fonte).toMatch(new RegExp(`const ${limiter} = new RateLimiter\\(`));
  });

  it("aplica o teto ANTES da primeira chamada de auditoria", () => {
    const posTeto = fonte.indexOf(`applyRateLimit(req, ${limiter})`);
    // A primeira OCORRÊNCIA de uso, não a declaração do helper.
    const posAuditoria = fonte.search(new RegExp(`\\n\\s+(await )?${auditoria}\\(`));
    expect(posTeto).toBeGreaterThan(-1);
    expect(posAuditoria).toBeGreaterThan(-1);
    expect(posTeto).toBeLessThan(posAuditoria);
  });

  it("devolve a resposta 429 em vez de seguir adiante", () => {
    expect(fonte).toMatch(/if \(limitado\) return (log\.respond\(limitado\)|limitado);/);
  });
});

describe("RateLimiter: o comportamento em que a ordem se apoia", () => {
  it("libera até o limite e barra o excedente", async () => {
    const limiter = new RateLimiter({ maxRequests: 3, windowMs: 60_000, keyPrefix: "teste" });
    const ip = "203.0.113.7";
    const resultados = [];
    for (let i = 0; i < 5; i += 1) resultados.push(await limiter.check(ip));
    expect(resultados.map((r) => r.allowed)).toEqual([true, true, true, false, false]);
  });

  it("conta por identificador: um IP barrado não barra outro", async () => {
    const limiter = new RateLimiter({ maxRequests: 1, windowMs: 60_000, keyPrefix: "teste2" });
    expect((await limiter.check("198.51.100.1")).allowed).toBe(true);
    expect((await limiter.check("198.51.100.1")).allowed).toBe(false);
    expect((await limiter.check("198.51.100.2")).allowed).toBe(true);
  });
});
