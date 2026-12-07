// EDG-48 ? o teste de conexao MCP nao pode aprovar sem falar com o servidor.
// O runner antigo contava chaves em `mcp_api_keys` e devolvia ok=true mesmo com
// o `mcp-server` fora do ar. Estes testes travam o comportamento real de
// `pingMcp` (initialize sem chave => 401; com chave => tools/list 200).
// deno-lint-ignore-file no-import-prefix
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  pingMcp,
} from "../../supabase/functions/_shared/connection-test-runner.ts";

type Chamada = { method: string; url: string; key: string | undefined; body: string };

function mockFetch(
  respostas: Array<{ status: number; corpo?: string }>,
): { chamadas: Chamada[]; restaurar: () => void } {
  const chamadas: Chamada[] = [];
  const original = globalThis.fetch;
  let i = 0;
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    chamadas.push({
      method: init?.method ?? "GET",
      url: String(input),
      key: headers.get("X-MCP-Key") ?? undefined,
      body: String(init?.body ?? ""),
    });
    const r = respostas[i++] ?? { status: 500 };
    return Promise.resolve(new Response(r.corpo ?? "", { status: r.status }));
  }) as typeof fetch;
  return { chamadas, restaurar: () => { globalThis.fetch = original; } };
}

const URL_MCP = "https://projeto.supabase.co/functions/v1/mcp-server";

Deno.test("sem chave: 401 prova que o endpoint esta publicado", async () => {
  const m = mockFetch([{ status: 401, corpo: JSON.stringify({ error: "unauthenticated" }) }]);
  try {
    const r = await pingMcp(URL_MCP, undefined, 5000);
    assertEquals(r.ok, true);
    assertEquals(r.status, 401);
    assertEquals(m.chamadas[0].key, undefined);
    assertEquals(JSON.parse(m.chamadas[0].body).method, "initialize");
  } finally {
    m.restaurar();
  }
});

Deno.test("sem chave: 200 sem credencial e anomalia (nao autentica)", async () => {
  const m = mockFetch([{ status: 200, corpo: "{}" }]);
  try {
    const r = await pingMcp(URL_MCP, undefined, 5000);
    assertEquals(r.ok, false);
  } finally {
    m.restaurar();
  }
});

Deno.test("com chave valida: initialize + tools/list retornam 200", async () => {
  const lista = JSON.stringify({
    jsonrpc: "2.0",
    id: 2,
    result: { tools: [{ name: "ping" }, { name: "list_products" }] },
  });
  const m = mockFetch([{ status: 200, corpo: "{}" }, { status: 200, corpo: lista }]);
  try {
    const r = await pingMcp(URL_MCP, "chave-de-teste-123456", 5000);
    assertEquals(r.ok, true);
    assertEquals(m.chamadas.length, 2);
    assertEquals(m.chamadas[0].key, "chave-de-teste-123456");
    assertEquals(JSON.parse(m.chamadas[1].body).method, "tools/list");
    assertEquals(r.message, "2 ferramenta(s) MCP disponiveis");
  } finally {
    m.restaurar();
  }
});

Deno.test("com chave recusada: 401 vira falha, nao verde", async () => {
  const m = mockFetch([{ status: 401, corpo: "{}" }]);
  try {
    const r = await pingMcp(URL_MCP, "chave-errada-123456", 5000);
    assertEquals(r.ok, false);
    assertEquals(r.error, "chave MCP recusada pelo servidor");
  } finally {
    m.restaurar();
  }
});

Deno.test("o caso mcp nao conta mais chaves do banco para aprovar", async () => {
  const fonte = await Deno.readTextFile(
    new URL("../../supabase/functions/_shared/connection-test-runner.ts", import.meta.url),
  );
  assertEquals(fonte.includes("chave(s) MCP ativa(s)"), false);
  assertEquals(fonte.includes("await pingMcp("), true);
});
