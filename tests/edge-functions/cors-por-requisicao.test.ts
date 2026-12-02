import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/**
 * Medido em 02/12/2026: 11 edges guardavam os cabeçalhos de CORS num `let` de
 * escopo de MÓDULO e o reatribuíam a cada requisição; o auxiliar de resposta
 * lia essa variável compartilhada. Em Deno o laço de eventos é único, e entre a
 * atribuição e a resposta existe `await` — nesse intervalo outra requisição
 * sobrescreve a variável.
 *
 * Severidade, com precisão: NÃO é roubo de dado entre origens. `getCorsHeaders`
 * só devolve origem da allowlist (origem desconhecida recebe o fallback), então
 * o valor vazado é sempre uma origem já autorizada. O efeito é falha
 * INTERMITENTE de CORS: o navegador bloqueia a resposta porque o cabeçalho não
 * corresponde a quem pediu.
 *
 * `external-db-bridge` parecia afetada numa primeira medição e NÃO está: o
 * `let` dela é dentro do handler (`index.ts:450`), logo já é por requisição.
 */

const CORRIGIDAS = [
  { nome: "block-ip-temporarily", aux: "jsonRes", fabrica: "criarJsonRes" },
  { nome: "force-global-logout", aux: "jsonRes", fabrica: "criarJsonRes" },
  { nome: "mcp-keys-issue", aux: "jsonResponse", fabrica: "criarJsonResponse" },
  { nome: "mcp-keys-revoke", aux: "jsonResponse", fabrica: "criarJsonResponse" },
  { nome: "mcp-keys-rotate", aux: "jsonResponse", fabrica: "criarJsonResponse" },
  { nome: "mcp-keys-update", aux: "jsonResponse", fabrica: "criarJsonResponse" },
  { nome: "ownership-audit", aux: "json", fabrica: "criarJson" },
  { nome: "ownership-repair", aux: "json", fabrica: "criarJson" },
  { nome: "rls-matrix-export", aux: "json", fabrica: "criarJson" },
  { nome: "step-up-verify", aux: "json", fabrica: "criarJson" },
  { nome: "crm-db-bridge", aux: "jsonResponse", fabrica: "criarJsonResponse" },
] as const;

describe.each(CORRIGIDAS)("$nome: cabeçalho de CORS por requisição", ({ nome, aux, fabrica }) => {
  const fonte = readFileSync(`supabase/functions/${nome}/index.ts`, "utf8");

  it("não tem mais `let corsHeaders` em escopo de módulo", () => {
    // Coluna 0 = escopo de módulo. Indentado seria dentro de função, que é o
    // que queremos.
    expect(fonte).not.toMatch(/^let corsHeaders/m);
  });

  it("não reatribui a variável compartilhada", () => {
    expect(fonte).not.toMatch(/^\s+corsHeaders = getCorsHeaders\(req\);/m);
  });

  it("declara os cabeçalhos com `const`, dentro do handler", () => {
    expect(fonte).toMatch(/^\s+const corsHeaders = getCorsHeaders\(req\);/m);
  });

  it("tem a fábrica do auxiliar e a liga aos cabeçalhos daquela requisição", () => {
    expect(fonte).toMatch(new RegExp(`function ${fabrica}\\(corsHeaders: Record<string, string>\\)`));
    expect(fonte).toMatch(new RegExp(`const ${aux} = ${fabrica}\\(corsHeaders\\);`));
  });
});

describe("crm-db-bridge: o caso que precisou de parâmetro, não de closure", () => {
  const fonte = readFileSync("supabase/functions/crm-db-bridge/index.ts", "utf8");

  // Aqui o auxiliar é usado por 13 funções de escopo de MÓDULO, não só pelo
  // handler. Closure não alcança essas — `deno check` reprova com TS2552 — então
  // os cabeçalhos passam a ser o primeiro parâmetro de cada uma, e cada função
  // liga a sua própria instância. Os pontos de chamada de `jsonResponse` dentro
  // delas (38) seguem intactos; mudaram 18 chamadas das 13 funções.
  const COM_PARAMETRO = [
    "authenticateRequest",
    "createOptionalSelectFallback",
    "createOptionalWriteError",
    "handleBatch",
    "handleInsert",
    "handleUpdate",
    "handleDelete",
    "handleSelect",
    "handleSearch",
    "handleQuoteCompanies",
    "handleQuoteContacts",
    "handleIndustryPeers",
    "handleQuoteDirectory",
  ];

  it.each(COM_PARAMETRO)("%s recebe os cabeçalhos por parâmetro", (fn) => {
    expect(fonte).toMatch(new RegExp(`function ${fn}\\(corsHeaders: Record<string, string>`));
  });

  it("cada função liga a própria instância do auxiliar", () => {
    const ligacoes = fonte.match(/const jsonResponse = criarJsonResponse\(corsHeaders\);/g) ?? [];
    // 13 funções + o handler.
    expect(ligacoes.length).toBe(COM_PARAMETRO.length + 1);
  });
});

describe("external-db-bridge: não estava afetada, e o teste registra isso", () => {
  const fonte = readFileSync("supabase/functions/external-db-bridge/index.ts", "utf8");

  it("o `let` dela é dentro do handler, não em escopo de módulo", () => {
    expect(fonte).not.toMatch(/^let corsHeaders/m);
    expect(fonte).toMatch(/^\s+let corsHeaders: Record<string, string> = \{ \.\.\.restrictiveCorsHeaders \};/m);
  });
});

describe("o mecanismo da corrida, em código", () => {
  it("variável compartilhada de módulo entrega o cabeçalho da OUTRA requisição", async () => {
    let compartilhado: Record<string, string> = {};
    const responder = () => ({ ...compartilhado });

    const atender = async (origem: string, esperaMs: number) => {
      compartilhado = { "Access-Control-Allow-Origin": origem };
      await new Promise((r) => setTimeout(r, esperaMs));
      return responder();
    };

    // A entra primeiro e espera mais; B entra depois e sobrescreve.
    const [a, b] = await Promise.all([atender("https://a.exemplo", 20), atender("https://b.exemplo", 1)]);
    expect(a["Access-Control-Allow-Origin"]).toBe("https://b.exemplo"); // ← o bug
    expect(b["Access-Control-Allow-Origin"]).toBe("https://b.exemplo");
  });

  it("com fábrica ligada por closure, cada requisição mantém o seu", async () => {
    const criarResponder = (corsHeaders: Record<string, string>) => () => ({ ...corsHeaders });

    const atender = async (origem: string, esperaMs: number) => {
      const corsHeaders = { "Access-Control-Allow-Origin": origem };
      const responder = criarResponder(corsHeaders);
      await new Promise((r) => setTimeout(r, esperaMs));
      return responder();
    };

    const [a, b] = await Promise.all([atender("https://a.exemplo", 20), atender("https://b.exemplo", 1)]);
    expect(a["Access-Control-Allow-Origin"]).toBe("https://a.exemplo");
    expect(b["Access-Control-Allow-Origin"]).toBe("https://b.exemplo");
  });
});
