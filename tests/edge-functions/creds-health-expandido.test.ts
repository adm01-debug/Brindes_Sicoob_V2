/**
 * Regressao EDG-09: o snapshot de credenciais existia so no crm-db-bridge, mas
 * quem quebra por credencial errada com mais frequencia e o chat (contexto do
 * cliente) e o catalogo externo. Sem o op, o diagnostico era manual.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (nome: string) =>
  readFileSync(resolve(process.cwd(), `supabase/functions/${nome}/index.ts`), "utf-8");

describe("?op=creds_health nas edges de chat e catálogo", () => {
  it("expert-chat expõe o snapshot das credenciais do CRM", () => {
    const fonte = ler("expert-chat");
    expect(fonte).toContain('searchParams.get("op") === "creds_health"');
    expect(fonte).toContain("EXTERNAL_CRM_SERVICE_ROLE_KEY");
    expect(fonte).toContain("await authenticateRequest(req)");
  });

  it("external-db-bridge expõe o snapshot do Promobrind", () => {
    const fonte = ler("external-db-bridge");
    expect(fonte).toContain('searchParams.get("op") === "creds_health"');
    expect(fonte).toContain("EXTERNAL_PROMOBRIND_SERVICE_ROLE_KEY");
  });
});