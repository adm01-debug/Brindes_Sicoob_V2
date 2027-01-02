// A ponte inteira, com perfil admin e um Singu simulado que conta chamadas.
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

const PORTAL = "https://portal.exemplo.test";
const SINGU = "https://crm.exemplo.test";
const AMBIENTE: Record<string, string> = { SUPABASE_URL: PORTAL, EXTERNAL_CRM_URL: SINGU };
const chamadasAoSingu: string[] = [];
let singuForaDoAr = false;

Deno.env.get = (nome: string) => AMBIENTE[nome] ?? (/^(SUPABASE|EXTERNAL_CRM)_.*KEY$/.test(nome) ? `sb_publishable_${"x".repeat(24)}` : undefined);

const responder = (corpo: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(corpo), { status, headers: { "content-type": "application/json" } }));

globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  const metodo = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
  if (url.origin === SINGU) {
    chamadasAoSingu.push(`${metodo} ${url.pathname}`);
    return singuForaDoAr ? responder({ message: "segredo-interno" }, 500) : responder([]);
  }
  if (url.pathname.endsWith("/auth/v1/user")) return responder({ id: "11111111-1111-4111-8111-111111111111" });
  if (url.pathname.endsWith("/user_roles")) return responder([{ role: "admin" }]);
  if (url.pathname.endsWith("/profiles")) return responder([{ is_active: true, deleted_at: null }]);
  if (url.pathname.endsWith("/rpc/check_rate_limit")) return responder({ allowed: true });
  return responder([]);
};

let ponte: (req: Request) => Response | Promise<Response>;
Object.defineProperty(Deno, "serve", { configurable: true, value: (fn: typeof ponte) => { ponte = fn; } });
await import("./index.ts");

async function pedir(corpo: string, autenticado = true) {
  // Espera o aquecimento de boot (uma leitura) para não contar na chamada medida.
  await new Promise((pronto) => setTimeout(pronto, 20));
  chamadasAoSingu.length = 0;
  const resposta = await ponte(new Request(`${PORTAL}/functions/v1/crm-db-bridge`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
      ...(autenticado ? { authorization: "Bearer token-de-teste" } : {}),
    },
    body: corpo,
  }));
  return { status: resposta.status, texto: await resposta.text() };
}

const id = "22222222-2222-4222-8222-222222222222";
const livre = { sanitizeOps: false, sanitizeResources: false };

async function recusaSemTocarNoSingu(corpo: unknown, status = 400) {
  const resposta = await pedir(typeof corpo === "string" ? corpo : JSON.stringify(corpo));
  assertEquals(resposta.status, status, resposta.texto);
  assertEquals(chamadasAoSingu, []);
}

Deno.test({ name: "controle: admin consulta empresa e a chamada ao Singu é contada", ...livre, async fn() {
  const resposta = await pedir(JSON.stringify({ operation: "select", table: "companies", limit: 1000 }));
  assertEquals(resposta.status, 200, resposta.texto);
  assertEquals(chamadasAoSingu, ["GET /rest/v1/companies"]);
} });

Deno.test({ name: "admin não insere no cadastro do Singu", ...livre, fn: () =>
  recusaSemTocarNoSingu({ operation: "insert", table: "companies", data: { razao_social: "Empresa Teste" } }) });

Deno.test({ name: "admin não altera o cadastro do Singu", ...livre, fn: () =>
  recusaSemTocarNoSingu({ operation: "update", table: "contacts", id, data: { nome: "Teste" } }) });

Deno.test({ name: "admin não apaga o cadastro do Singu", ...livre, fn: () =>
  recusaSemTocarNoSingu({ operation: "delete", table: "companies", id }) });

Deno.test({ name: "lote com leitura e gravação é recusado inteiro", ...livre, fn: () =>
  recusaSemTocarNoSingu({ operation: "batch", queries: [{ table: "companies" }, { operation: "delete", table: "contacts" }] }) });

Deno.test({ name: "nome de operação fora da lista, corpo vazio e pedido sem operação são recusados", ...livre, async fn() {
  for (const corpo of [{ operation: "INSERT", table: "companies" }, { operation: " insert ", table: "companies" }, { operation: "upsert", table: "companies" }, { operation: "rpc" }, {}, ""]) {
    await recusaSemTocarNoSingu(corpo);
  }
} });

Deno.test({ name: "duas inserções simultâneas de admin são recusadas", ...livre, async fn() {
  const corpo = JSON.stringify({ operation: "insert", table: "companies" });
  const respostas = await Promise.all([pedir(corpo), pedir(corpo)]);
  assertEquals(respostas.map((r) => r.status), [400, 400]);
  assertEquals(chamadasAoSingu, []);
} });

Deno.test({ name: "sem login a ponte recusa sem tocar no Singu", ...livre, async fn() {
  const resposta = await pedir(JSON.stringify({ operation: "select", table: "companies" }), false);
  assertEquals(resposta.status, 401);
  assertEquals(chamadasAoSingu, []);
} });

Deno.test({ name: "Singu fora do ar vira erro tratado, sem detalhe interno", ...livre, async fn() {
  singuForaDoAr = true;
  const resposta = await pedir(JSON.stringify({ operation: "select", table: "companies" }));
  singuForaDoAr = false;
  assert(resposta.status >= 500, resposta.texto);
  assert(chamadasAoSingu.length > 0, "o Singu simulado precisa ter sido chamado");
  assert(!resposta.texto.includes("segredo-interno"), resposta.texto);
} });
