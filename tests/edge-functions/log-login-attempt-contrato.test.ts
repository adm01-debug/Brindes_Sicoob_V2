/**
 * Contrato da edge log-login-attempt (EXT-AUD10-07).
 *
 * O que a ficha apontava: o log de login era forjável porque `ip_address` e
 * `success` vinham do navegador (`ip_address: 'client'`), e o bloqueio de força
 * bruta vivia no `sessionStorage`, sumindo ao trocar de aba/aparelho. Estes
 * testes fixam as decisões que passaram para o servidor e, por análise da
 * fonte da edge, que ela não volta a aceitar IP/resultado do corpo.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  LOGIN_LOCKOUT,
  UNVERIFIED_SUCCESS_REASON,
  decideLockout,
  normalizeAttemptEmail,
  resolveAttemptSuccess,
} from "../../supabase/functions/log-login-attempt/contract";

const EDGE_SOURCE = readFileSync(
  resolve(__dirname, "../../supabase/functions/log-login-attempt/index.ts"),
  "utf8",
);

describe("resolveAttemptSuccess", () => {
  it("recusa sucesso alegado sem sessão em vez de gravar como falha", () => {
    const r = resolveAttemptSuccess(true, null, "a@b.com");
    expect(r.verified).toBe(false);
    expect(r.success).toBe(false);
    expect(r.failureReason).toBe(UNVERIFIED_SUCCESS_REASON);
  });

  it("recusa sucesso de sessão de outro e-mail", () => {
    const r = resolveAttemptSuccess(true, "outro@b.com", "a@b.com");
    expect(r.verified).toBe(false);
  });

  it("aceita sucesso provado pela sessão do mesmo e-mail, ignorando caixa e espaços", () => {
    const r = resolveAttemptSuccess(true, " A@B.com ", "a@b.com");
    expect(r).toEqual({ success: true, failureReason: null, verified: true });
  });

  it("mantém falha declarada como falha, sem inventar motivo", () => {
    const r = resolveAttemptSuccess(false, null, "a@b.com");
    expect(r).toEqual({ success: false, failureReason: null, verified: true });
  });
});

describe("decideLockout", () => {
  const now = Date.parse("2026-12-18T12:00:00.000Z");
  const minute = 60_000;

  it("não bloqueia abaixo do limite", () => {
    const d = decideLockout([now - minute, now - 2 * minute], now);
    expect(d).toEqual({ locked: false, failedAttempts: 2, remainingSeconds: 0 });
  });

  it("bloqueia no limite e aponta quando a falha mais antiga expira", () => {
    const failures = [now - minute, now - 2 * minute, now - 3 * minute, now - 4 * minute, now - 2.5 * minute];
    const d = decideLockout(failures, now);
    expect(d.locked).toBe(true);
    expect(d.failedAttempts).toBe(5);
    // a mais antiga (4 min) sai da janela de 5 min em 1 min
    expect(d.remainingSeconds).toBe(60);
  });

  it("ignora falhas fora da janela móvel", () => {
    const old = now - (LOGIN_LOCKOUT.windowSeconds + 60) * 1000;
    const d = decideLockout([old, old, old, old, old, now - minute], now);
    expect(d.locked).toBe(false);
    expect(d.failedAttempts).toBe(1);
  });
});

describe("normalizeAttemptEmail", () => {
  it("usa a mesma chave para log e consulta de bloqueio", () => {
    expect(normalizeAttemptEmail("  A@B.com ")).toBe("a@b.com");
  });
});

describe("fonte da edge", () => {
  it("não aceita ip_address do corpo e deriva o IP dos cabeçalhos", () => {
    expect(EDGE_SOURCE).not.toContain("ip_address: z.string");
    expect(EDGE_SOURCE).toContain("rateLimitClientIp(req.headers)");
  });

  it("prova o sucesso com o JWT do chamador", () => {
    expect(EDGE_SOURCE).toContain("admin.auth.getUser(token)");
    expect(EDGE_SOURCE).toContain("resolveAttemptSuccess(");
  });

  it("consulta o bloqueio durável em login_attempts", () => {
    expect(EDGE_SOURCE).toContain('.from("login_attempts")');
    expect(EDGE_SOURCE).toContain('.eq("success", false)');
  });
});
