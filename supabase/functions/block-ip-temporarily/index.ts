import { getCorsHeaders } from "../_shared/cors.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { createStructuredLogger } from "../_shared/structured-logger.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";
import { contractResponseHeaders, parseContractBody } from "../_shared/contract-envelope.ts";
import { EDGE_CONTRACT_LEGACY_MESSAGES, EDGE_CONTRACTS } from "../_shared/edge-contracts.ts";
import { z } from "../_shared/zod-validate.ts";

interface CorpoDeBloqueio {
  ip?: string | null;
  reason?: string | null;
  hours?: unknown;
}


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
function criarJsonRes(corsHeaders: Record<string, string>) {
  return (body: unknown, status = 200) => {
    return new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  };
}

// Aceita IPv4, IPv6 e CIDR (validação leve, banco rejeita malformado via type inet)
const IP_REGEX = /^[0-9a-fA-F:.\/]{3,45}$/;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: getCorsHeaders(req) });
  }

  const corsHeaders = getCorsHeaders(req);

  const jsonRes = criarJsonRes(corsHeaders);
  const requestId = getOrCreateRequestId(req);
  const log = createStructuredLogger({ fn: "block-ip-temporarily", requestId, req });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      log.warn("ip_block_unauthorized", { reason: "missing_authorization" });
      return jsonRes({ error: "Não autorizado" }, 401);
    }

    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user: caller }, error: callerError } = await callerClient.auth.getUser();
    if (callerError || !caller) {
      log.warn("ip_block_unauthorized", { reason: "invalid_session" });
      return jsonRes({ error: "Não autorizado" }, 401);
    }

    const { data: callerRole } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", caller.id)
      .single();

    if (callerRole?.role !== "admin") {
      log.warn("ip_block_forbidden", { role: callerRole?.role ?? null });
      return jsonRes({ error: "Apenas admins podem bloquear IPs" }, 403);
    }

    // Contrato depois da checagem de admin de propósito: quem não é admin
    // recebe 403 e não aprende a forma do corpo.
    const contrato = await parseContractBody<CorpoDeBloqueio>(
      req,
      z,
      EDGE_CONTRACTS["block-ip-temporarily"],
      {
        corsHeaders,
        requestId,
        legacyMessages: EDGE_CONTRACT_LEGACY_MESSAGES["block-ip-temporarily"],
      },
    );
    if (!contrato.ok) {
      log.warn("ip_block_invalid_body", { reason: "contract_rejected" });
      return contrato.response;
    }
    const body = contrato.data;

    const ip = (body.ip || "").trim();
    if (!ip || !IP_REGEX.test(ip) || ip.length > 45) {
      log.warn("ip_block_invalid_ip", { length: ip.length });
      return jsonRes({ error: "IP inválido (use IPv4, IPv6 ou CIDR)" }, 400);
    }

    const hours = Math.max(1, Math.min(720, Number(body.hours) || 24));
    const reason = (body.reason || "Bloqueio temporário via Security Center").slice(0, 500);
    const expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();

    const { error: insertErr } = await supabaseAdmin.from("ip_access_control").insert({
      ip_address: ip,
      list_type: "block",
      reason,
      expires_at: expiresAt,
      created_by: caller.id,
    });

    if (insertErr) {
      log.error("ip_block_insert_failed", { err: insertErr.message });
      return jsonRes({ error: insertErr.message }, 500);
    }

    const ua = req.headers.get("user-agent") || null;
    const callerIp =
      req.headers.get("cf-connecting-ip") ||
      req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
      null;

    await supabaseAdmin.from("admin_audit_log").insert({
      user_id: caller.id,
      action: "ip_block_temporary",
      resource_type: "ip_access_control",
      resource_id: ip,
      details: { ip, hours, reason, expires_at: expiresAt },
      ip_address: callerIp,
      user_agent: ua,
    });

    log.info("ip_block_applied", { hours, expires_at: expiresAt });
    return new Response(JSON.stringify({ success: true, ip, expires_at: expiresAt, hours }), {
      status: 200,
      headers: contractResponseHeaders(contrato.version, corsHeaders),
    });
  } catch (err) {
    log.error("ip_block_uncaught", { err: err instanceof Error ? err.message : String(err) });
    return jsonRes({ error: err instanceof Error ? err.message : "Erro interno" }, 500);
  }
});
