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
    expect(fonte).toContain('method: "tools/call"');
    expect(fonte).toContain('name: "ping"');
    expect(fonte).toContain("/functions/v1/mcp-server");
  });

  it("não afirma sucesso quando o pong não chega", () => {
    const trechoMcp = fonte.slice(fonte.indexOf('} else if (type === "mcp")'));
    const bloco = trechoMcp.slice(0, trechoMcp.indexOf('} else {'));
    expect(bloco).toContain("await pingMcp(");
    expect(bloco).not.toMatch(/ok:\s*true/);
  });
});