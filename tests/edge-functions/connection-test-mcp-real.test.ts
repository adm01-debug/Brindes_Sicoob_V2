/**
 * Regressao EDG-48: a aba MCP de /admin/conexoes dizia "ok" contando chaves na
 * tabela, sem falar com o `mcp-server`. Se o servidor estivesse fora, o painel
 * continuava verde.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const fonte = readFileSync(
  resolve(process.cwd(), "supabase/functions/_shared/connection-test-runner.ts"),
  "utf-8",
);

describe("connection-test-runner / MCP", () => {
  it("faz POST real no mcp-server em vez de só contar chaves", () => {
    // O protocolo que ficou na main e o handshake MCP (`initialize` + `tools/list`);
    // a versao anterior desta assercao esperava `tools/call ping`, que nunca existiu.
    expect(fonte).toContain('method: "initialize"');
    expect(fonte).toContain('method: "tools/list"');
    expect(fonte).toContain("/functions/v1/mcp-server");
  });

  it("atravessa o gateway com sessao de servico", () => {
    // Sem `Authorization` o 401 vem do gateway e o painel leria como "publicado".
    expect(fonte).toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(fonte).toContain("Bearer ${serviceKey}");
  });

  it("não afirma sucesso quando o pong não chega", () => {
    const trechoMcp = fonte.slice(fonte.indexOf('} else if (type === "mcp")'));
    const bloco = trechoMcp.slice(0, trechoMcp.indexOf('} else {'));
    expect(bloco).toContain("await pingMcp(");
    expect(bloco).not.toMatch(/ok:\s*true/);
  });
});