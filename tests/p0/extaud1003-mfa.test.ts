import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

const mfaModule = read("supabase/functions/_shared/mfa.ts");
const manageUsers = read("supabase/functions/manage-users/index.ts");
const secretsManager = read("supabase/functions/secrets-manager/index.ts");
const authorize = read("supabase/functions/_shared/authorize.ts");

describe("EXT-AUD10-03 — ações privilegiadas exigem segundo fator", () => {
  it("lê o nível do claim `aal` do JWT assinado, não do corpo do request", () => {
    expect(mfaModule).toContain("payload?.aal");
    expect(mfaModule).toContain('aal !== "aal2"');
    // Não pode depender de getAuthenticatorAssuranceLevel(token): no Deno a
    // versão resolvida não aceita o token e leria a sessão do client.
    expect(mfaModule).not.toMatch(/await client\.auth\.mfa\.getAuthenticatorAssuranceLevel\(/);
    expect(mfaModule).toContain("listFactors()");
  });

  it("só trava quem tem fator verificado; sem fator a operação continua", () => {
    expect(mfaModule).toContain('f.status === "verified"');
    expect(mfaModule).toContain("if (!hasVerifiedFactor) return { ok: true, forced: false };");
  });

  it("falha de leitura do nível recusa a operação", () => {
    expect(mfaModule).toContain('reason: "lookup_failed"');
  });

  it("manage-users barra criar/trocar senha antes de qualquer escrita", () => {
    const gate = manageUsers.indexOf("checkAal2(callerClient, token)");
    const create = manageUsers.indexOf("payload.action === 'create'");
    expect(gate).toBeGreaterThan(-1);
    expect(create).toBeGreaterThan(-1);
    expect(gate).toBeLessThan(create);
    expect(manageUsers).toContain("error: 'mfa_required'");
  });

  it("secrets-manager barra escrita de credencial e audita a recusa", () => {
    const gate = secretsManager.indexOf("checkAal2(userClient, aalToken)");
    const payload = secretsManager.indexOf("BodySchema.safeParse(");
    expect(gate).toBeGreaterThan(-1);
    expect(payload).toBeGreaterThan(-1);
    expect(gate).toBeLessThan(payload);
    expect(secretsManager).toContain("auditDenied(userData.user.id, mfa.reason");
    expect(secretsManager).toContain('code: "mfa_required"');
  });

  it("authorize expõe requireAal2 e o aplica antes de resolver o papel", () => {
    expect(authorize).toContain("requireAal2?: boolean");
    const gate = authorize.indexOf("checkAal2(supabaseUser, token)");
    const roles = authorize.indexOf('from("user_roles")\n    .select("role")');
    expect(gate).toBeGreaterThan(-1);
    expect(roles).toBeGreaterThan(-1);
    expect(gate).toBeLessThan(roles);
    expect(authorize).toContain('error: "mfa_required"');
  });
});