import { authorize } from "../_shared/authorize.ts";
import { getCorsHeaders, handleCorsPreflightIfNeeded } from "../_shared/cors.ts";
import { withStructuredLogging } from "../_shared/structured-logger.ts";
import { contractResponseHeaders, parseContractBody } from "../_shared/contract-envelope.ts";
import { EDGE_CONTRACT_LEGACY_MESSAGES, EDGE_CONTRACTS } from "../_shared/edge-contracts.ts";
import { z } from "../_shared/zod-validate.ts";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Só `action` tem forma fixa: os outros campos continuam `unknown` porque o
 * caminho `list` não os validava, e a checagem de `reconcile` (linhas abaixo)
 * segue sendo a que os estreita.
 */
interface CorpoDeReconciliacao {
  action: string;
  deliveryId?: unknown;
  resolution?: unknown;
  reason?: unknown;
  providerId?: unknown;
}

Deno.serve(withStructuredLogging("sicoob-approval-reconciliation", async (req) => {
  const preflight = handleCorsPreflightIfNeeded(req);
  if (preflight) return preflight;
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status,
    headers: { ...getCorsHeaders(req), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
  if (req.method !== "POST") return json({ error: "metodo_nao_permitido" }, 405);

  const auth = await authorize(req, { requireRole: "supervisor", enforceServerSide: true });
  if (!auth.ok) return auth.response;
  // Validação depois do `authorize`: quem não é supervisor recebe 401/403 e não
  // aprende a forma do corpo.
  const contrato = await parseContractBody<CorpoDeReconciliacao>(
    req,
    z,
    EDGE_CONTRACTS["sicoob-approval-reconciliation"],
    {
      corsHeaders: { ...getCorsHeaders(req), "Cache-Control": "no-store" },
      legacyMessages: EDGE_CONTRACT_LEGACY_MESSAGES["sicoob-approval-reconciliation"],
    },
  );
  if (!contrato.ok) return contrato.response;
  const body = contrato.data;

  if (body.action === "list") {
    const health = await auth.supabaseAdmin.rpc("monitor_sicoob_approval_worker");
    if (health.error) return json({ error: "monitoramento_indisponivel" }, 503);
    const { data, error } = await auth.supabaseAdmin
      .from("sicoob_approval_deliveries")
      .select("id,request_id,event_kind,channel,state,attempts,last_error_code,provider_id,created_at,updated_at,reconciliation")
      .in("state", ["uncertain", "failed"])
      .is("reconciliation", null)
      .order("updated_at", { ascending: true })
      .limit(100);
    if (error) return json({ error: "fila_indisponivel" }, 503);
    const deliveries = (data ?? []).map((delivery) => ({
      ...delivery,
      destination_label: delivery.channel === "email" ? "E-mail configurado" : "Webhook Slack configurado",
    }));
    // O worker despacha a cada minuto; sem este historico, um `failed_24h`
    // alto nao diz QUANDO nem POR QUE falhou.
    const { data: dispatches, error: erroDispatches } = await auth.supabaseAdmin
      .from("sicoob_approval_worker_dispatches")
      .select("id,request_id,state,status_code,error_message,requested_at,completed_at")
      .order("requested_at", { ascending: false })
      .limit(50);
    if (erroDispatches) return json({ error: "historico_indisponivel" }, 503);

    return new Response(JSON.stringify({ deliveries, workerHealth: health.data, dispatches: dispatches ?? [] }), {
      headers: contractResponseHeaders(contrato.version, { ...getCorsHeaders(req), "Cache-Control": "no-store" }),
    });
  }

  if (body.action !== "reconcile" || typeof body.deliveryId !== "string" || !uuid.test(body.deliveryId)
      || !["delivered", "requeue"].includes(String(body.resolution))
      || typeof body.reason !== "string" || body.reason.trim().length < 10 || body.reason.trim().length > 500
      || (body.resolution === "delivered" && (typeof body.providerId !== "string" || !body.providerId.trim()))) {
    return json({ error: "reconciliacao_invalida" }, 400);
  }

  const operator = `${auth.user.email ?? "sem-email"} (${auth.user.id})`.slice(0, 200);
  const { data, error } = await auth.supabaseAdmin.rpc("reconcile_sicoob_approval_delivery", {
    p_delivery_id: body.deliveryId,
    p_resolution: body.resolution,
    p_provider_id: typeof body.providerId === "string" ? body.providerId.trim() || null : null,
    p_reason: body.reason.trim(),
    p_operator: operator,
  });
  if (error) return json({ error: "reconciliacao_recusada" }, error.code === "P0002" ? 404 : 409);
  return new Response(JSON.stringify({ success: true, deliveryId: data }), {
    headers: contractResponseHeaders(contrato.version, { ...getCorsHeaders(req), "Cache-Control": "no-store" }),
  });
}));
