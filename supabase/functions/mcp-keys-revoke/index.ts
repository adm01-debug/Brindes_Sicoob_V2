import { getCorsHeaders } from "../_shared/cors.ts";
/**
 * mcp-keys-revoke
 *
 * Revoga uma chave MCP server-side, registrando IP/UA + request_id +
 * payload_summary antes do trigger DB.
 */
import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { z } from "npm:zod@3.23.8";
import { getOrCreateRequestId, REQUEST_ID_HEADER } from "../_shared/request-id.ts";
import { createStructuredLogger } from "../_shared/structured-logger.ts";
import { writeAuditEntry, summarizePayload, extractRequestMeta } from "../_shared/audit-log.ts";
import { recordMcpViolation, mapViolationReason } from "../_shared/mcp-violations.ts";
import { castRpcResult } from "../_shared/supabase-client-adapter.ts";
import { deferBackgroundTask } from "../_shared/background-task.ts";

import { RateLimiter, applyRateLimit } from "../_shared/rate-limiter.ts";

// Teto por IP ANTES de qualquer auditoria. Medido em 02/12/2026: estas funcoes
// gravavam em `admin_audit_log` com service_role ANTES de devolver 401 (para
// registrar a tentativa, o que e boa pratica) e nao tinham referencia nenhuma a
// rate limit — ou seja, quem nao tem credencial podia inserir linha de auditoria
// a vontade e poluir a tabela usada para pericia. O precedente no repositorio e
// a `ai-recommendations`, que limita antes da protecao (index.ts:6-7).
// LIMITE CONHECIDO: o contador de `RateLimiter` e em memoria do isolate
// (_shared/rate-limiter.ts), entao o teto e por isolate, nao global. Barra a
// enxurrada do caso comum sem acrescentar escrita nenhuma; nao e cota dura.
const mcpKeysRevokeLimiter = new RateLimiter({ maxRequests: 10, windowMs: 60_000, keyPrefix: "mcp-keys-revoke" });


type RpcEnvelope<T> = { data: T | null; error: { message: string } | null };

const SOURCE = "mcp-keys-revoke";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

const BodySchema = z.object({
  key_id: z.string().uuid(),
  reason: z.string().trim().max(500).optional().nullable(),
  /** Token de step-up (senha + OTP) — obrigatório para revogar qualquer chave MCP. */
  step_up_token: z.string().min(32).max(256).optional().nullable(),
});

/**
 * Fabrica do auxiliar de resposta, ligada aos cabecalhos DAQUELA requisicao.
 *
 * Antes, `corsHeaders` era um `let` de escopo de MODULO reatribuido a cada
 * requisicao, e o auxiliar lia essa variavel compartilhada. Em Deno o laco de
 * eventos e unico: entre a atribuicao e a resposta existe `await`, e nesse
 * intervalo outra requisicao sobrescreve a variavel — a resposta de A sai com o
 * `Access-Control-Allow-Origin` de B. Medido em 02/12/2026 em 12 funcoes, com
 * janelas de 5 a 39 `await`.
 *
 * Nao e roubo de dado entre origens: `getCorsHeaders` so devolve origem da
 * allowlist, e origem desconhecida recebe o fallback. O efeito e falha
 * INTERMITENTE de CORS — o navegador bloqueia a resposta porque o cabecalho nao
 * corresponde a quem pediu. Da chamado de "as vezes nao carrega" que ninguem
 * reproduz.
 *
 * A fabrica mantem todos os pontos de chamada intactos: o `const` dentro do
 * handler tem o mesmo nome do auxiliar de antes.
 */
function criarJsonResponse(corsHeaders: Record<string, string>) {
  return (body: unknown, status: number, requestId: string) => {
    return new Response(JSON.stringify({ ...(body as object), request_id: requestId }), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json", [REQUEST_ID_HEADER]: requestId },
    });
  };
}

Deno.serve(async (req) => {
  const requestId = getOrCreateRequestId(req);
  const log = createStructuredLogger({ fn: "mcp-keys-revoke", requestId, req });
  
  const corsHeaders = getCorsHeaders(req);
  
  const jsonResponse = criarJsonResponse(corsHeaders);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  
  log.info("request_start");
  const startedAt = new Date().toISOString();
  const startedMs = Date.now();
  const { ip, ua } = extractRequestMeta(req);

  if (req.method !== "POST") {
    log.warn("method_not_allowed", { method: req.method });
    return log.respond(jsonResponse({ error: "method_not_allowed" }, 405, requestId));
  }

  const limitado = await applyRateLimit(req, mcpKeysRevokeLimiter);
  if (limitado) return log.respond(limitado);

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let userId: string | null = null;
  let rawBody: unknown = null;

  const auditFailure = async (
    status: "error" | "denied",
    action: string,
    extra: Record<string, unknown>,
    resourceId?: string | null,
  ) => {
    await writeAuditEntry(admin, {
      user_id: userId,
      action,
      resource_type: "mcp_api_key",
      resource_id: resourceId ?? null,
      ip_address: ip,
      user_agent: ua,
      request_id: requestId,
      started_at: startedAt,
      finished_at: new Date().toISOString(),
      duration_ms: Date.now() - startedMs,
      status,
      payload_summary: summarizePayload(rawBody),
      source: SOURCE,
      details: extra,
    });
    if (status === "denied") {
      await recordMcpViolation(admin, {
        userId,
        reason: mapViolationReason(extra?.reason),
        source: SOURCE,
        operation: "revoke",
        targetKeyId: resourceId ?? null,
        ip, userAgent: ua, requestId,
        details: extra,
      });
    }
  };

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const jwt = authHeader.replace(/^Bearer\s+/i, "");
    if (!jwt) {
      log.warn("unauthenticated_missing_jwt");
      deferBackgroundTask(
        auditFailure("denied", "mcp_key.revoke_denied", { reason: "unauthenticated" }),
        "mcp-keys-revoke:unauthenticated",
      );
      return log.respond(jsonResponse({ error: "unauthenticated" }, 401, requestId));
    }

    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${jwt}` } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) {
      log.warn("unauthenticated_invalid_jwt");
      deferBackgroundTask(
        auditFailure("denied", "mcp_key.revoke_denied", { reason: "invalid_jwt" }),
        "mcp-keys-revoke:invalid-jwt",
      );
      return log.respond(jsonResponse({ error: "unauthenticated" }, 401, requestId));
    }
    userId = userData.user.id;

    const { data: roleCheck, error: roleErr } = await castRpcResult<RpcEnvelope<boolean>>(
      admin.rpc("is_dev", { _user_id: userId }),
    );
    if (roleErr) {
      log.error("role_check_failed", { err: roleErr });
      await auditFailure("error", "mcp_key.revoke_error", { reason: "role_check_failed", detail: roleErr.message });
      return log.respond(jsonResponse({ error: "internal_error", detail: roleErr.message }, 500, requestId));
    }
    if (!roleCheck) {
      log.warn("forbidden_not_dev", { userId });
      await auditFailure("denied", "mcp_key.revoke_denied", { reason: "not_dev" });
      return log.respond(jsonResponse({ error: "forbidden", message: "Apenas desenvolvedores podem revogar chaves MCP." }, 403, requestId));
    }

    try { rawBody = await req.json(); } catch {
      log.warn("invalid_json_body");
      await auditFailure("error", "mcp_key.revoke_error", { reason: "invalid_json" });
      return log.respond(jsonResponse({ error: "invalid_json" }, 400, requestId));
    }
    const parsed = BodySchema.safeParse(rawBody);
    if (!parsed.success) {
      const fields = parsed.error.flatten().fieldErrors;
      log.warn("validation_failed", { fields });
      await auditFailure("denied", "mcp_key.revoke_denied", { reason: "validation_failed", fields });
      return log.respond(jsonResponse({ error: "validation_failed", fields }, 422, requestId));
    }
    const { key_id, reason, step_up_token } = parsed.data;

    // Step-up OBRIGATÓRIO antes de revogar qualquer chave MCP.
    // Revogação tem efeito imediato em todas as integrações; exigimos confirmação por
    // senha + OTP recente (validados em consume_step_up_token, que re-checa is_dev no consumo).
    if (!step_up_token) {
      log.warn("step_up_token_missing", { key_id });
      await auditFailure("denied", "mcp_key.revoke_denied", { reason: "step_up_required" }, key_id);
      return log.respond(jsonResponse(
        { error: "step_up_required", message: "Confirme sua identidade (senha + código por e-mail) antes de revogar uma chave MCP." },
        403,
        requestId,
      ));
    }
    const { data: stepUpOk, error: stepUpErr } = await castRpcResult<RpcEnvelope<boolean>>(
      userClient.rpc("consume_step_up_token", {
        _token: step_up_token,
        _expected_action: "mcp_key_revoke",
        _expected_target: key_id,
      }),
    );
    if (stepUpErr || !stepUpOk) {
      log.warn("step_up_token_invalid", { key_id, err: stepUpErr });
      await auditFailure("denied", "mcp_key.revoke_denied", { reason: "step_up_invalid", detail: stepUpErr?.message, expected_action: "mcp_key_revoke" }, key_id);
      return log.respond(jsonResponse(
        { error: "step_up_invalid", message: "Verificação dupla expirou ou é inválida. Refaça a confirmação." },
        403,
        requestId,
      ));
    }

    const { data: existing, error: fetchErr } = await admin
      .from("mcp_api_keys")
      .select("id, key_prefix, name, scopes, revoked_at")
      .eq("id", key_id)
      .maybeSingle();
    if (fetchErr) {
      log.error("fetch_key_failed", { key_id, err: fetchErr });
      await auditFailure("error", "mcp_key.revoke_error", { reason: "fetch_failed", detail: fetchErr.message }, key_id);
      return log.respond(jsonResponse({ error: "internal_error", detail: fetchErr.message }, 500, requestId));
    }
    if (!existing) {
      log.warn("key_not_found", { key_id });
      await auditFailure("denied", "mcp_key.revoke_denied", { reason: "not_found" }, key_id);
      return log.respond(jsonResponse({ error: "not_found" }, 404, requestId));
    }
    if (existing.revoked_at) {
      log.warn("key_already_revoked", { key_id });
      await auditFailure("denied", "mcp_key.revoke_denied", { reason: "already_revoked" }, key_id);
      return log.respond(jsonResponse({ error: "already_revoked" }, 409, requestId));
    }

    // O ator é registrado explicitamente em writeAuditEntry abaixo.
    // Uma RPC separada com SET LOCAL não propagaria o ator à transação do UPDATE.

    const revokedAt = new Date().toISOString();
    const { error: updErr } = await admin
      .from("mcp_api_keys")
      .update({ revoked_at: revokedAt })
      .eq("id", key_id);
    if (updErr) {
      log.error("revoke_update_failed", { key_id, err: updErr });
      await auditFailure("error", "mcp_key.revoke_error", { reason: "update_failed", detail: updErr.message }, key_id);
      return log.respond(jsonResponse({ error: "update_failed", detail: updErr.message }, 500, requestId));
    }

    await writeAuditEntry(admin, {
      user_id: userId,
      action: "mcp_key.revoked",
      resource_type: "mcp_api_key",
      resource_id: existing.id,
      ip_address: ip,
      user_agent: ua,
      request_id: requestId,
      started_at: startedAt,
      finished_at: new Date().toISOString(),
      duration_ms: Date.now() - startedMs,
      status: "success",
      payload_summary: summarizePayload(rawBody),
      source: SOURCE,
      details: {
        key_prefix: existing.key_prefix,
        name: existing.name,
        scopes: existing.scopes,
        is_full_access: (existing.scopes ?? []).includes("*"),
        revoked_at: revokedAt,
        reason: reason ?? null,
      },
    });

    log.info("key_revoked_success", { key_id });
    return log.respond(jsonResponse({ ok: true, id: existing.id, revoked_at: revokedAt }, 200, requestId));
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    log.error("request_uncaught_error", { err });
    await auditFailure("error", "mcp_key.revoke_error", { reason: "uncaught", detail });
    return log.respond(jsonResponse({ error: "internal_error", detail }, 500, requestId));
  }
});
