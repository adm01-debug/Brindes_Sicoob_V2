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

// ----------------------------------------------------------------------------
// Catalogo (banco externo via external-db-bridge)
// ----------------------------------------------------------------------------
// O catalogo nao vive neste banco: a leitura tem de passar pelo bridge, que
// guarda a credencial do banco externo e aplica a politica de tabela publica.
// `supabase.from("products")` aqui devolveria vazio para sempre.

type RespostaBridge = {
  success?: boolean;
  error?: string;
  data?: unknown;
  records?: unknown[];
  total?: number;
};

async function consultarCatalogo(body: Record<string, unknown>): Promise<RespostaBridge> {
  const { data, error } = await supabase.functions.invoke("external-db-bridge", { body });
  if (error) throw new Error(error.message);
  const resposta = (await castRpcResult<RespostaBridge>(data)) ?? {};
  if (resposta.success === false) throw new Error(resposta.error || "Falha ao consultar o catalogo");
  return resposta;
}

function linhasDoCatalogo(envelope: RespostaBridge): unknown[] {
  return envelope.records ?? (Array.isArray(envelope.data) ? envelope.data : []);
}

defineTool<{ search: string; limit?: number }>(
  "search_products",
  { scope: "products:read", mode: "read" },
  "Busca produtos do catalogo pelo nome.",
  {
    type: "object",
    properties: {
      search: { type: "string" },
      limit: { type: "number", default: 20 },
    },
    required: ["search"],
  },
  async ({ search, limit }) => {
    const termo = String(search ?? "").trim();
    if (!termo) throw new Error("Informe o termo de busca");
    const lim = Math.min(Math.max(Number(limit ?? 20), 1), 50);
    const envelope = await consultarCatalogo({
      table: "products",
      operation: "select",
      filters: { name: `ilike.%${escapeIlikeSearchTerm(termo)}%` },
      limit: lim,
      orderBy: { column: "name", ascending: true },
      countMode: "none",
    });
    return { content: [{ type: "text", text: JSON.stringify(linhasDoCatalogo(envelope), null, 2) }] };
  },
);

defineTool<{ product_id: string }>(
  "get_product",
  { scope: "products:read", mode: "read" },
  "Detalha um produto do catalogo pelo id.",
  {
    type: "object",
    properties: { product_id: { type: "string" } },
    required: ["product_id"],
  },
  async ({ product_id }) => {
    const id = String(product_id ?? "").trim();
    if (!id) throw new Error("Informe product_id");
    const envelope = await consultarCatalogo({
      table: "products",
      operation: "select",
      filters: { id },
      limit: 1,
      countMode: "none",
    });
    const [produto] = linhasDoCatalogo(envelope);
    if (!produto) throw new Error(`Produto ${id} nao encontrado`);
    return { content: [{ type: "text", text: JSON.stringify(produto, null, 2) }] };
  },
);

defineTool<{ product_id: string; limit?: number }>(
  "get_variants",
  { scope: "products:read", mode: "read" },
  "Lista as variacoes de um produto (cores, tamanhos, SKUs).",
  {
    type: "object",
    properties: {
      product_id: { type: "string" },
      limit: { type: "number", default: 100 },
    },
    required: ["product_id"],
  },
  async ({ product_id, limit }) => {
    const id = String(product_id ?? "").trim();
    if (!id) throw new Error("Informe product_id");
    const lim = Math.min(Math.max(Number(limit ?? 100), 1), 200);
    const envelope = await consultarCatalogo({
      table: "product_variants",
      operation: "select",
      filters: { product_id: id },
      limit: lim,
      countMode: "none",
    });
    return { content: [{ type: "text", text: JSON.stringify(linhasDoCatalogo(envelope), null, 2) }] };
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

// ????????????????????????????????????????????????????????????????????????????
// CODE tools (GitHub) ? escopos `code:read` / `code:write`
//
// Os validadores de `codigo.ts` existiam sem consumidor: os escopos `code:*`
// j? eram oferecidos na emiss?o de chaves e a UI prometia `list_repo_files`,
// `read_repo_file` e `write_repo_file`, mas nenhuma tool respondia por eles.
// ????????????????????????????????????????????????????????????????????????????

const GITHUB_API = "https://api.github.com";

function repoConfigurado(): { ok: true; repositorio: string } | { ok: false; motivo: string } {
  const alvo = validarRepositorio(Deno.env.get("GITHUB_REPO"));
  if (!alvo.ok) return { ok: false, motivo: "GITHUB_REPO n?o configurado nesta inst?ncia." };
  return alvo;
}

async function githubFetch(caminho: string, init: RequestInit = {}): Promise<Response> {
  const token = Deno.env.get("GITHUB_TOKEN");
  if (!token) throw new Error("GITHUB_TOKEN n?o configurado.");
  return await fetch(`${GITHUB_API}${caminho}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(init.headers as Record<string, string> | undefined ?? {}),
    },
  });
}

function textoJson(valor: unknown): ToolResult {
  return { content: [{ type: "text", text: JSON.stringify(valor, null, 2) }] };
}

defineTool<{ caminho?: string; branch?: string }>(
  "list_repo_files",
  { scope: "code:read", mode: "read" },
  "Lista arquivos e pastas de um diret?rio do reposit?rio (raiz quando omisso).",
  {
    type: "object",
    properties: {
      caminho: { type: "string", description: "Diret?rio relativo ? raiz (opcional)" },
      branch: { type: "string", description: "Branch a consultar (padr?o: a padr?o do repo)" },
    },
  },
  async ({ caminho, branch }) => {
    const repo = repoConfigurado();
    if (!repo.ok) throw new Error(repo.motivo);
    let pasta = "";
    if (caminho) {
      const alvo = validarCaminho(caminho);
      if (!alvo.ok) throw new Error(alvo.motivo);
      pasta = alvo.caminho;
    }
    const qs = branch ? `?ref=${encodeURIComponent(branch)}` : "";
    const resposta = await githubFetch(
      `/repos/${repo.repositorio}/contents/${pasta}${qs}`,
    );
    if (!resposta.ok) throw new Error(`GitHub ${resposta.status} ao listar "${pasta || "/"}".`);
    const dados = await resposta.json();
    if (!Array.isArray(dados)) throw new Error(`"${pasta}" ? um arquivo, n?o um diret?rio.`);
    return textoJson(resumirEntradas(dados));
  },
);

defineTool<{ caminho: string; branch?: string }>(
  "read_repo_file",
  { scope: "code:read", mode: "read" },
  "L? o conte?do de um arquivo do reposit?rio (limite de 200 KB).",
  {
    type: "object",
    properties: {
      caminho: { type: "string", description: "Caminho relativo ? raiz do reposit?rio" },
      branch: { type: "string", description: "Branch a consultar (opcional)" },
    },
    required: ["caminho"],
  },
  async ({ caminho, branch }) => {
    const repo = repoConfigurado();
    if (!repo.ok) throw new Error(repo.motivo);
    const alvo = validarCaminho(caminho);
    if (!alvo.ok) throw new Error(alvo.motivo);
    const qs = branch ? `?ref=${encodeURIComponent(branch)}` : "";
    const resposta = await githubFetch(`/repos/${repo.repositorio}/contents/${alvo.caminho}${qs}`);
    if (!resposta.ok) throw new Error(`GitHub ${resposta.status} ao ler "${alvo.caminho}".`);
    const dados = await resposta.json();
    if (Array.isArray(dados)) throw new Error(`"${alvo.caminho}" ? um diret?rio.`);
    if (!leituraPermitida(dados.size)) {
      throw new Error(`Arquivo com ${dados.size} bytes passa do limite de leitura.`);
    }
    return textoJson({
      caminho: alvo.caminho,
      sha: dados.sha,
      tamanho: dados.size,
      conteudo: decodificarConteudo(dados.content),
    });
  },
);

defineTool<{ caminho: string; conteudo: string; branch?: string; mensagem?: string }>(
  "write_repo_file",
  { scope: "code:write", mode: "write" },
  "Grava um arquivo numa branch de trabalho. Nunca em main/master: abra PR.",
  {
    type: "object",
    properties: {
      caminho: { type: "string", description: "Caminho relativo ? raiz do reposit?rio" },
      conteudo: { type: "string", description: "Conte?do completo do arquivo (texto)" },
      branch: {
        type: "string",
        description: "Branch de trabalho alvo (main e master s?o recusadas)",
      },
      mensagem: { type: "string", description: "Mensagem do commit (opcional)" },
    },
    required: ["caminho", "conteudo", "branch"],
  },
  async ({ caminho, conteudo, branch, mensagem }) => {
    const repo = repoConfigurado();
    if (!repo.ok) throw new Error(repo.motivo);
    const alvo = validarCaminho(caminho);
    if (!alvo.ok) throw new Error(alvo.motivo);
    const destino = branchAceitaEscrita(branch, "");
    if (!destino.ok) throw new Error(destino.motivo);

    // O SHA ? obrigat?rio para atualizar arquivo existente (409 sem ele).
    const atual = await githubFetch(
      `/repos/${repo.repositorio}/contents/${alvo.caminho}?ref=${encodeURIComponent(destino.branch)}`,
    );
    const existente = atual.ok ? await atual.json() : null;
    if (!atual.ok && atual.status !== 404) {
      throw new Error(`GitHub ${atual.status} ao consultar "${alvo.caminho}".`);
    }
    if (existente && Array.isArray(existente)) throw new Error(`"${alvo.caminho}" ? um diret?rio.`);

    const corpo: Record<string, unknown> = {
      message: mensagem?.trim() || `chore: atualiza ${alvo.caminho}`,
      content: codificarConteudo(conteudo),
      branch: destino.branch,
    };
    if (existente?.sha) corpo.sha = existente.sha;

    const resposta = await githubFetch(`/repos/${repo.repositorio}/contents/${alvo.caminho}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corpo),
    });
    if (!resposta.ok) {
      const detalhe = await resposta.text().catch(() => "");
      throw new Error(`GitHub ${resposta.status} ao gravar "${alvo.caminho}": ${detalhe.slice(0, 200)}`);
    }
    const dados = await resposta.json();
    return textoJson({
      caminho: alvo.caminho,
      branch: destino.branch,
      commit: dados.commit?.sha ?? null,
      html_url: dados.commit?.html_url ?? null,
    });
  },
);

Deno.serve(withStructuredLogging("mcp-server", app.fetch));
