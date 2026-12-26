import { getCorsHeaders } from "../_shared/cors.ts";
import { escapeIlikeSearchTerm } from "../_shared/ilike-pattern.ts";
// MCP server for Claude Desktop / other Lovable projects.
// Authenticates via X-MCP-Key header (validated in DB against mcp_api_keys.key_hash).
// Each tool declares { scope, mode } and is gated centrally before running.
// Every tool invocation is audited (granted, denied, error) with consistent error codes.
import { Hono } from "hono";
import { McpServer, StreamableHttpTransport } from "mcp-lite";
import { createClient } from "@supabase/supabase-js";
import { getOrCreateRequestId, REQUEST_ID_HEADER } from "../_shared/request-id.ts";
// PLC-36: logger estruturado SSOT para request_start/request_end (status + duração).
import { withStructuredLogging } from "../_shared/structured-logger.ts";
import { summarizePayload } from "../_shared/audit-log.ts";
import { castRpcResult } from "../_shared/supabase-client-adapter.ts";
import { getReadOnlyCatalogClient } from "../_shared/catalog-client.ts";
import {
  LIMITE_MAXIMO,
  normalizarLimite,
  resumirPedido,
  resumirProdutos,
  termoDeBuscaValido,
} from "./ferramentas.ts";
import { resolveCredentials } from "../_shared/credentials.ts";
import {
  branchAceitaEscrita,
  codificarConteudo,
  decodificarConteudo,
  leituraPermitida,
  resumirEntradas,
  validarCaminho,
  validarRepositorio,
} from "./codigo.ts";

type ValidateMcpKeyRow = {
  key_id: string;
  scopes: string[] | null;
  block_reason: string | null;
  created_by: string | null;
};

const SOURCE = "mcp-server";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

// ────────────────────────────────────────────────────────────────────────────
// Scope governance
// ────────────────────────────────────────────────────────────────────────────

type ToolMode = "read" | "write" | "admin";

interface AuthCtx {
  keyId: string;
  scopes: Set<string>;
  isFull: boolean;
  ip: string | null;
  ua: string | null;
  requestId: string;
  startedAt: string;
  startedMs: number;
}

interface ToolGuard {
  scope: string;     // e.g. "quotes:read", "quotes:write"
  mode: ToolMode;    // for audit + UX
}

// Standardized error codes for clients (matches admin_audit_log details.error_code)
const ERR = {
  UNAUTHENTICATED: "MCP_UNAUTHENTICATED",
  KEY_REVOKED: "MCP_KEY_REVOKED",
  KEY_EXPIRED: "MCP_KEY_EXPIRED",
  KEY_AUTO_REVOKED_DEV: "MCP_KEY_AUTO_REVOKED_DEV_LOST",
  SCOPE_MISSING: "MCP_SCOPE_MISSING",
  WRITE_FORBIDDEN: "MCP_WRITE_FORBIDDEN",
  INTERNAL: "MCP_INTERNAL_ERROR",
} as const;

class McpAuthError extends Error {
  code: string;
  status: number;
  meta: Record<string, unknown>;
  constructor(code: string, message: string, status = 403, meta: Record<string, unknown> = {}) {
    super(message);
    this.code = code;
    this.status = status;
    this.meta = meta;
  }
}

async function audit(
  action: "mcp_tool.granted" | "mcp_tool.denied" | "mcp_tool.error",
  ctx: AuthCtx | null,
  details: Record<string, unknown>,
  opts: {
    status: "success" | "denied" | "error";
    payloadSummary?: Record<string, unknown>;
  },
) {
  try {
    const finishedAt = new Date().toISOString();
    const startedAt = ctx?.startedAt ?? finishedAt;
    const duration = ctx ? Date.now() - ctx.startedMs : 0;
    await supabase.from("admin_audit_log").insert({
      user_id: null,
      action,
      resource_type: "mcp_api_key",
      resource_id: ctx?.keyId ?? null,
      ip_address: ctx?.ip ?? null,
      user_agent: ctx?.ua ?? null,
      request_id: ctx?.requestId ?? null,
      started_at: startedAt,
      finished_at: finishedAt,
      duration_ms: duration,
      status: opts.status,
      payload_summary: opts.payloadSummary ?? {},
      source: SOURCE,
      details: {
        ...details,
        is_full_access: ctx?.isFull ?? false,
      },
    });
  } catch (_) {
    // never fail the request because of audit failure
  }
}

/** Resultado detalhado de autenticação para suportar auditoria diferenciada. */
type AuthResult =
  | { kind: "ok"; ctx: AuthCtx }
  | {
      kind: "blocked";
      reason: "grantor_lost_dev" | "revoked" | "expired";
      keyId: string | null;
      createdBy: string | null;
    }
  | { kind: "no_key" }
  | { kind: "invalid_key" };

async function authenticate(req: Request): Promise<AuthResult> {
  const key = req.headers.get("x-mcp-key") || "";
  if (!key || key.length < 16) return { kind: "no_key" };

  const { data, error } = await castRpcResult<{
    data: ValidateMcpKeyRow | ValidateMcpKeyRow[] | null;
    error: { message: string } | null;
  }>(supabase.rpc("validate_mcp_key", { _key_plain: key }));
  if (error) return { kind: "invalid_key" };

  const rows: ValidateMcpKeyRow[] = Array.isArray(data) ? data : (data ? [data] : []);
  if (rows.length === 0) return { kind: "invalid_key" };
  const row = rows[0];

  // Block reasons explícitos do RPC: chave existe mas foi rejeitada.
  if (row.block_reason) {
    const reason = row.block_reason as "grantor_lost_dev" | "revoked" | "expired";
    return { kind: "blocked", reason, keyId: row.key_id ?? null, createdBy: row.created_by ?? null };
  }

  if (!row.scopes) return { kind: "invalid_key" };

  const scopes = new Set<string>(row.scopes);
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("cf-connecting-ip") ??
    null;
  const ua = req.headers.get("user-agent") ?? null;
  const requestId = getOrCreateRequestId(req);
  return {
    kind: "ok",
    ctx: {
      keyId: row.key_id,
      scopes,
      isFull: scopes.has("*"),
      ip,
      ua,
      requestId,
      startedAt: new Date().toISOString(),
      startedMs: Date.now(),
    },
  };
}

/**
 * Central authorization. Throws McpAuthError if the caller cannot run the tool.
 * Write/admin tools require an EXPLICIT matching scope — wildcard "*" is the only
 * scope that bypasses the explicit-write requirement.
 */
function authorizeTool(ctx: AuthCtx | null, toolName: string, guard: ToolGuard): AuthCtx {
  if (!ctx) {
    throw new McpAuthError(ERR.UNAUTHENTICATED, "Chave MCP inválida ou ausente.", 401);
  }
  // Wildcard always passes — but it was already gated at issuance with strong friction.
  if (ctx.isFull) return ctx;

  const hasScope = ctx.scopes.has(guard.scope);
  if (!hasScope) {
    throw new McpAuthError(
      ERR.SCOPE_MISSING,
      `Acesso negado: a ferramenta "${toolName}" requer o escopo "${guard.scope}" (modo ${guard.mode}). Sua chave possui: [${[...ctx.scopes].join(", ") || "nenhum"}].`,
      403,
      { required_scope: guard.scope, mode: guard.mode, available_scopes: [...ctx.scopes] },
    );
  }

  // Defensive double-check: write/admin tools must NEVER run from a read-only scope.
  if (guard.mode !== "read") {
    const isWriteScope = guard.scope.endsWith(":write") || guard.scope === "*";
    if (!isWriteScope) {
      throw new McpAuthError(
        ERR.WRITE_FORBIDDEN,
        `Configuração inválida: ferramenta "${toolName}" em modo "${guard.mode}" exige escopo terminando em :write.`,
        403,
        { required_scope: guard.scope, mode: guard.mode },
      );
    }
  }
  return ctx;
}

// ────────────────────────────────────────────────────────────────────────────
// Tool wrapper: gate + audit + error normalization
// ────────────────────────────────────────────────────────────────────────────

type ToolResult = { content: Array<{ type: "text"; text: string }> };
type ToolHandler<I> = (input: I, ctx: AuthCtx) => Promise<ToolResult> | ToolResult;

function defineTool<I>(
  name: string,
  guard: ToolGuard,
  description: string,
  inputSchema: Record<string, unknown>,
  handler: ToolHandler<I>,
) {
  mcpServer.tool(name, {
    description: `${description} [scope: ${guard.scope} | mode: ${guard.mode}]`,
    inputSchema,
    handler: async (input: I): Promise<ToolResult> => {
      const ctx = currentCtx;
      const startedAt = Date.now();
      const payloadSummary = summarizePayload(input);
      try {
        const authed = authorizeTool(ctx, name, guard);
        const result = await handler(input, authed);
        await audit(
          "mcp_tool.granted",
          authed,
          { tool: name, scope: guard.scope, mode: guard.mode, duration_ms: Date.now() - startedAt },
          { status: "success", payloadSummary },
        );
        return result;
      } catch (err) {
        if (err instanceof McpAuthError) {
          await audit(
            "mcp_tool.denied",
            ctx,
            { tool: name, scope: guard.scope, mode: guard.mode, error_code: err.code, ...err.meta },
            { status: "denied", payloadSummary },
          );
          throw new Error(`[${err.code}] ${err.message}`);
        }
        await audit(
          "mcp_tool.error",
          ctx,
          {
            tool: name,
            scope: guard.scope,
            mode: guard.mode,
            error_code: ERR.INTERNAL,
            message: err instanceof Error ? err.message : String(err),
          },
          { status: "error", payloadSummary },
        );
        throw err instanceof Error ? err : new Error(String(err));
      }
    },
  });
}

const mcpServer = new McpServer({
  name: "promogifts-mcp",
  version: "1.1.0",
});

// We resolve the auth context from a per-request module-level holder.
let currentCtx: AuthCtx | null = null;

// ────────────────────────────────────────────────────────────────────────────
// READ tools
// ────────────────────────────────────────────────────────────────────────────

defineTool<{ status?: string; limit?: number }>(
  "list_quotes",
  { scope: "quotes:read", mode: "read" },
  "Lista os orçamentos mais recentes (limite 50).",
  {
    type: "object",
    properties: {
      status: { type: "string", description: "Filtrar por status (opcional)" },
      limit: { type: "number", description: "Máximo 50", default: 20 },
    },
  },
  async ({ status, limit }) => {
    const lim = Math.min(Math.max(Number(limit ?? 20), 1), 50);
    let q = supabase.from("quotes").select(
      "id, quote_number, status, client_name, client_email, total, created_at, updated_at",
    ).order("created_at", { ascending: false }).limit(lim);
    if (status) q = q.eq("status", status);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

defineTool<{ id: string }>(
  "get_quote",
  { scope: "quotes:read", mode: "read" },
  "Detalha um orçamento por id.",
  {
    type: "object",
    required: ["id"],
    properties: { id: { type: "string", description: "UUID do orçamento" } },
  },
  async ({ id }) => {
    const { data, error } = await supabase.from("quotes").select("*, quote_items(*)").eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

defineTool<{ search?: string; limit?: number }>(
  "list_companies",
  { scope: "crm:read", mode: "read" },
  "Lista as últimas empresas/clientes do CRM.",
  {
    type: "object",
    properties: { search: { type: "string" }, limit: { type: "number", default: 20 } },
  },
  async ({ search, limit }) => {
    const lim = Math.min(Math.max(Number(limit ?? 20), 1), 50);
    let q = supabase.from("quotes").select("client_name, client_email, client_company")
      .not("client_name", "is", null).limit(lim);
    // Sem escapar, um `%` ou `_` no termo transforma a busca por cliente em
    // varredura: devolve nomes que ninguém pediu.
    if (search) q = q.ilike("client_name", `%${escapeIlikeSearchTerm(search)}%`);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

defineTool<{ limit?: number }>(
  "list_recent_orders",
  { scope: "orders:read", mode: "read" },
  "Lista os pedidos mais recentes.",
  {
    type: "object",
    properties: { limit: { type: "number", default: 20 } },
  },
  async ({ limit }) => {
    const lim = Math.min(Math.max(Number(limit ?? 20), 1), 50);
    const { data, error } = await supabase.from("orders").select(
      "id, order_number, status, fulfillment_status, client_name, total, created_at",
    ).order("created_at", { ascending: false }).limit(lim);
    if (error) throw new Error(error.message);
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

// ────────────────────────────────────────────────────────────────────────────
// EDG-50: catálogo, estoque e status de pedido
// ────────────────────────────────────────────────────────────────────────────

defineTool<{ termo: string; limit?: number }>(
  "search_products",
  { scope: "products:read", mode: "read" },
  "Busca produtos do catálogo por nome, SKU ou categoria e devolve preço e estoque por variante.",
  {
    type: "object",
    required: ["termo"],
    properties: {
      termo: { type: "string", description: "Nome, SKU ou categoria (mínimo 2 caracteres)" },
      limit: { type: "number", description: `Máximo ${LIMITE_MAXIMO}`, default: 20 },
    },
  },
  async ({ termo, limit }) => {
    const termoOk = termoDeBuscaValido(termo);
    if (!termoOk.ok) throw new Error(termoOk.motivo);
    // `,` e `()` fecham o filtro `.or()` do PostgREST: precisam sair antes.
    const seguro = termoOk.termo.replace(/[,()%*]/g, " ").trim();
    if (seguro.length < 2) throw new Error("Termo de busca inválido.");

    // O portal não tem tabela `products`: ela vive no catálogo externo.
    const catalogo = await getReadOnlyCatalogClient();
    if (!catalogo) throw new Error("Catálogo externo não configurado.");

    const lim = normalizarLimite(limit);
    const { data: produtos, error } = await catalogo
      .from("products")
      .select("id, name, sku, category_name, sale_price, price")
      .eq("is_active", true)
      .or(`name.ilike.%${seguro}%,sku.ilike.%${seguro}%,category_name.ilike.%${seguro}%`)
      .limit(lim);
    if (error) throw new Error(error.message);

    const ids = (produtos ?? []).map((p) => String(p.id));
    let variantes: Array<Record<string, unknown>> = [];
    if (ids.length > 0) {
      // `product_variants` é a fonte que o front já lê (`useProductVariants`),
      // com `stock_quantity` por cor — o mesmo número que a tela mostra.
      const { data: estoque, error: erroEstoque } = await catalogo
        .from("product_variants")
        .select("product_id, sku, color_name, stock_quantity")
        .eq("is_active", true)
        .in("product_id", ids)
        .limit(LIMITE_MAXIMO * 20);
      if (erroEstoque) throw new Error(erroEstoque.message);
      variantes = estoque ?? [];
    }

    const resumo = resumirProdutos(produtos ?? [], variantes);
    return { content: [{ type: "text", text: JSON.stringify(resumo, null, 2) }] };
  },
);

defineTool<{ id?: string; numero?: string }>(
  "get_order_status",
  { scope: "orders:read", mode: "read" },
  "Mostra status, entrega e rastreio de um pedido pelo id ou pelo número.",
  {
    type: "object",
    properties: {
      id: { type: "string", description: "UUID do pedido" },
      numero: { type: "string", description: "Número do pedido (ex.: PED-123)" },
    },
  },
  async ({ id, numero }) => {
    const ident = String(id ?? "").trim();
    const num = String(numero ?? "").trim();
    if (!ident && !num) throw new Error("Informe o id ou o número do pedido.");

    const colunas =
      "id, order_number, status, fulfillment_status, total, created_at, updated_at, tracking_number, shipping_carrier, shipping_delivery_forecast, client_name";
    let q = supabase.from("orders").select(colunas);
    // Número de pedido não é único no banco: devolve a lista em vez de um
    // `maybeSingle()` que estouraria em caso de duplicata.
    q = ident ? q.eq("id", ident) : q.eq("order_number", num);
    const { data, error } = await q.order("created_at", { ascending: false }).limit(LIMITE_MAXIMO);
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) throw new Error("Pedido não encontrado.");

    const pedidos = data.map((p) => resumirPedido(p as never));
    return { content: [{ type: "text", text: JSON.stringify(ident ? pedidos[0] : pedidos, null, 2) }] };
  },
);

// ────────────────────────────────────────────────────────────────────────────
// EDG-50: código-fonte (GitHub) — as tools que a UI já anunciava
// ────────────────────────────────────────────────────────────────────────────

/** Credencial e repositório das tools de código (mesmos nomes do `McpTab`). */
async function contextoGithub(): Promise<{ token: string; repositorio: string; branchPadrao: string }> {
  const cred = await resolveCredentials(["GITHUB_TOKEN", "GITHUB_REPO", "GITHUB_DEFAULT_BRANCH"]);
  const token = cred.GITHUB_TOKEN?.value ?? "";
  if (!token) throw new Error("GITHUB_TOKEN não configurado: as tools de código ficam indisponíveis.");
  const repo = validarRepositorio(cred.GITHUB_REPO?.value);
  if (!repo.ok) throw new Error(repo.motivo);
  return {
    token,
    repositorio: repo.repositorio,
    branchPadrao: cred.GITHUB_DEFAULT_BRANCH?.value ?? "main",
  };
}

async function chamarGithub(
  ctx: { token: string; repositorio: string },
  caminho: string,
  init: RequestInit = {},
): Promise<Response> {
  return await fetch(`https://api.github.com/repos/${ctx.repositorio}${caminho}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${ctx.token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "promogifts-mcp",
      ...(init.headers ?? {}),
    },
  });
}

async function erroGithub(res: Response, acao: string): Promise<never> {
  let detalhe = "";
  try {
    const corpo = await res.json();
    detalhe = String(corpo?.message ?? "");
  } catch (_) { /* corpo vazio */ }
  throw new Error(`${acao} falhou (HTTP ${res.status})${detalhe ? `: ${detalhe}` : ""}.`);
}

defineTool<{ caminho?: string; branch?: string }>(
  "list_repo_files",
  { scope: "code:read", mode: "read" },
  "Lista arquivos e pastas do repositório do app numa branch.",
  {
    type: "object",
    properties: {
      caminho: { type: "string", description: "Pasta relativa à raiz (vazio = raiz)" },
      branch: { type: "string", description: "Branch a listar (padrão: a configurada)" },
    },
  },
  async ({ caminho, branch }) => {
    const alvo = String(caminho ?? "").trim();
    let rel: string;
    if (alvo.length === 0) {
      rel = "";
    } else {
      const ok = validarCaminho(alvo);
      if (!ok.ok) throw new Error(ok.motivo);
      rel = `/${ok.caminho}`;
    }
    const ctx = await contextoGithub();
    const ref = String(branch ?? "").trim() || ctx.branchPadrao;
    const res = await chamarGithub(ctx, `/contents${rel}?ref=${encodeURIComponent(ref)}`);
    if (!res.ok) await erroGithub(res, "Listar arquivos");
    const dados = await res.json();
    if (!Array.isArray(dados)) throw new Error("O caminho aponta para um arquivo; use read_repo_file.");
    return {
      content: [{ type: "text", text: JSON.stringify({ branch: ref, caminho: rel || "/", entradas: resumirEntradas(dados) }, null, 2) }],
    };
  },
);

defineTool<{ caminho: string; branch?: string }>(
  "read_repo_file",
  { scope: "code:read", mode: "read" },
  "Lê o conteúdo de um arquivo do repositório do app.",
  {
    type: "object",
    required: ["caminho"],
    properties: {
      caminho: { type: "string", description: "Caminho relativo do arquivo" },
      branch: { type: "string", description: "Branch de origem (padrão: a configurada)" },
    },
  },
  async ({ caminho, branch }) => {
    const ok = validarCaminho(caminho);
    if (!ok.ok) throw new Error(ok.motivo);
    const ctx = await contextoGithub();
    const ref = String(branch ?? "").trim() || ctx.branchPadrao;
    const res = await chamarGithub(ctx, `/contents/${ok.caminho}?ref=${encodeURIComponent(ref)}`);
    if (!res.ok) await erroGithub(res, "Ler arquivo");
    const dados = await res.json();
    if (Array.isArray(dados)) throw new Error("O caminho é uma pasta; use list_repo_files.");
    if (!leituraPermitida(dados?.size)) {
      throw new Error(`Arquivo grande demais para o MCP (${dados?.size} bytes). Leia um trecho menor.`);
    }
    return {
      content: [{
        type: "text",
        text: JSON.stringify(
          { caminho: ok.caminho, branch: ref, sha: dados?.sha ?? null, tamanho: dados?.size ?? 0, conteudo: decodificarConteudo(dados?.content) },
          null,
          2,
        ),
      }],
    };
  },
);

defineTool<{ caminho: string; conteudo: string; branch: string; mensagem?: string; sha?: string }>(
  "write_repo_file",
  { scope: "code:write", mode: "write" },
  "Cria ou atualiza um arquivo numa branch de trabalho (nunca em main/master).",
  {
    type: "object",
    required: ["caminho", "conteudo", "branch"],
    properties: {
      caminho: { type: "string", description: "Caminho relativo do arquivo" },
      conteudo: { type: "string", description: "Novo conteúdo completo do arquivo" },
      branch: { type: "string", description: "Branch alvo (não pode ser main/master)" },
      mensagem: { type: "string", description: "Mensagem do commit" },
      sha: { type: "string", description: "sha do arquivo atual (obrigatório ao atualizar)" },
    },
  },
  async ({ caminho, conteudo, branch, mensagem, sha }) => {
    const okCaminho = validarCaminho(caminho);
    if (!okCaminho.ok) throw new Error(okCaminho.motivo);
    const okBranch = branchAceitaEscrita(branch, "");
    if (!okBranch.ok) throw new Error(okBranch.motivo);
    if (typeof conteudo !== "string" || conteudo.length === 0) throw new Error("Conteúdo vazio.");

    const ctx = await contextoGithub();
    // Atualizar exige o sha atual: sem ele o GitHub recusa, e é o que impede
    // sobrescrever em silêncio o trabalho de outro agente.
    if (!sha) {
      const atual = await chamarGithub(ctx, `/contents/${okCaminho.caminho}?ref=${encodeURIComponent(okBranch.branch)}`);
      if (atual.ok) {
        throw new Error("O arquivo já existe nessa branch: informe o sha atual para atualizá-lo.");
      }
    }

    const res = await chamarGithub(ctx, `/contents/${okCaminho.caminho}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: String(mensagem ?? "").trim() || `chore(mcp): atualiza ${okCaminho.caminho}`,
        content: codificarConteudo(conteudo),
        branch: okBranch.branch,
        ...(sha ? { sha } : {}),
      }),
    });
    if (!res.ok) await erroGithub(res, "Gravar arquivo");
    const dados = await res.json();
    return {
      content: [{
        type: "text",
        text: JSON.stringify({ caminho: okCaminho.caminho, branch: okBranch.branch, commit: dados?.commit?.sha ?? null }, null, 2),
      }],
    };
  },
);

// ────────────────────────────────────────────────────────────────────────────
// PING (no scope)
// ────────────────────────────────────────────────────────────────────────────

mcpServer.tool("ping", {
  description: "Verifica conectividade do MCP. [scope: nenhum | mode: read]",
  inputSchema: { type: "object", properties: {} },
  handler: () => {
    if (!currentCtx) throw new Error(`[${ERR.UNAUTHENTICATED}] Chave MCP inválida ou ausente.`);
    return { content: [{ type: "text", text: `pong (key ${currentCtx.keyId.slice(0, 8)}…, scopes: ${[...currentCtx.scopes].join(",") || "—"})` }] };
  },
});

// ────────────────────────────────────────────────────────────────────────────
// Transport
// ────────────────────────────────────────────────────────────────────────────

const transport = new StreamableHttpTransport();
const app = new Hono();

app.options("/*", (c) => new Response(null, { headers: getCorsHeaders(c.req.raw) }));

const httpHandler = transport.bind(mcpServer);

app.all("/*", async (c) => {
  const auth = await authenticate(c.req.raw);
  const reqId = getOrCreateRequestId(c.req.raw);
  const ip =
    c.req.raw.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    c.req.raw.headers.get("cf-connecting-ip") ??
    null;
  const ua = c.req.raw.headers.get("user-agent") ?? null;

  // ── Caminho 1: chave FULL bloqueada por perda de role dev (auto-revogada na validação)
  if (auth.kind === "blocked" && auth.reason === "grantor_lost_dev") {
    const nowIso = new Date().toISOString();
    try {
      await supabase.from("admin_audit_log").insert({
        user_id: auth.createdBy,
        action: "mcp_tool.denied_dev_revoked",
        resource_type: "mcp_api_key",
        resource_id: auth.keyId,
        ip_address: ip,
        user_agent: ua,
        request_id: reqId,
        started_at: nowIso,
        finished_at: nowIso,
        duration_ms: 0,
        status: "denied",
        payload_summary: {},
        source: SOURCE,
        details: {
          error_code: ERR.KEY_AUTO_REVOKED_DEV,
          reason: "grantor_lost_dev_at_use",
          is_full_access: true,
          created_by: auth.createdBy,
          key_id: auth.keyId,
          revoked_at: nowIso,
          method: c.req.raw.method,
        },
      });
    } catch (_) { /* never block on audit */ }
    return new Response(
      JSON.stringify({
        error: ERR.KEY_AUTO_REVOKED_DEV,
        message: "Chave MCP de escopo total revogada: emissor original perdeu o papel dev.",
        request_id: reqId,
      }),
      { status: 403, headers: { ...getCorsHeaders(c.req.raw), "Content-Type": "application/json", [REQUEST_ID_HEADER]: reqId } },
    );
  }

  // ── Caminho 2: chave revogada/expirada por outros motivos (audit leve)
  if (auth.kind === "blocked") {
    const nowIso = new Date().toISOString();
    const code = auth.reason === "expired" ? ERR.KEY_EXPIRED : ERR.KEY_REVOKED;
    try {
      await supabase.from("admin_audit_log").insert({
        user_id: auth.createdBy,
        action: "mcp_tool.denied",
        resource_type: "mcp_api_key",
        resource_id: auth.keyId,
        ip_address: ip,
        user_agent: ua,
        request_id: reqId,
        started_at: nowIso,
        finished_at: nowIso,
        duration_ms: 0,
        status: "denied",
        payload_summary: {},
        source: SOURCE,
        details: {
          error_code: code,
          reason: auth.reason,
          key_id: auth.keyId,
          created_by: auth.createdBy,
          method: c.req.raw.method,
        },
      });
    } catch (_) { /* never block on audit */ }
    return new Response(
      JSON.stringify({ error: code, message: `Chave MCP ${auth.reason}.`, request_id: reqId }),
      { status: 401, headers: { ...getCorsHeaders(c.req.raw), "Content-Type": "application/json", [REQUEST_ID_HEADER]: reqId } },
    );
  }

  // ── Caminho 3: chave inexistente ou ausente
  if (auth.kind !== "ok") {
    try {
      const keyHeader = c.req.raw.headers.get("x-mcp-key") || "";
      await supabase.from("admin_audit_log").insert({
        user_id: null,
        action: "mcp_tool.denied",
        resource_type: "mcp_api_key",
        resource_id: null,
        ip_address: ip,
        user_agent: ua,
        request_id: reqId,
        started_at: new Date().toISOString(),
        finished_at: new Date().toISOString(),
        duration_ms: 0,
        status: "denied",
        payload_summary: {},
        source: SOURCE,
        details: {
          error_code: ERR.UNAUTHENTICATED,
          reason: auth.kind === "no_key" ? "missing_key" : "invalid_key",
          key_length: keyHeader.length,
          method: c.req.raw.method,
        },
      });
    } catch (_) { /* never block on audit */ }
    return new Response(
      JSON.stringify({ error: ERR.UNAUTHENTICATED, message: "Chave MCP inválida ou ausente.", request_id: reqId }),
      { status: 401, headers: { ...getCorsHeaders(c.req.raw), "Content-Type": "application/json", [REQUEST_ID_HEADER]: reqId } },
    );
  }

  // ── Caminho feliz
  const ctx = auth.ctx;
  currentCtx = ctx;
  try {
    const res = await httpHandler(c.req.raw);
    const merged = new Headers(res.headers);
    for (const [k, v] of Object.entries(getCorsHeaders(c.req.raw))) merged.set(k, v);
    merged.set(REQUEST_ID_HEADER, ctx.requestId);
    return new Response(res.body, { status: res.status, headers: merged });
  } finally {
    currentCtx = null;
  }
});

Deno.serve(withStructuredLogging("mcp-server", app.fetch));
