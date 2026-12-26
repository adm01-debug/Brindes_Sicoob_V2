import { withStructuredLogging } from "../_shared/structured-logger.ts";
import { deliverApprovalNotification, type ApprovalDelivery } from "../_shared/approval-delivery.ts";
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import { guardPublicEndpoint, publicEndpointBudgets } from "../_shared/public-endpoint-guard.ts";
import { contractResponseHeaders, parseContractBody } from "../_shared/contract-envelope.ts";
import { EDGE_CONTRACT_LEGACY_MESSAGES, EDGE_CONTRACTS } from "../_shared/edge-contracts.ts";
import { z } from "../_shared/zod-validate.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-request-id, traceparent",
};

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Envelope do Database Webhook, direto ou embrulhado em `payload`. */
interface EnvelopeDeAprovacao {
  schema?: string;
  table?: string;
  record?: { id?: string };
}

interface EventoDeNotificacao extends EnvelopeDeAprovacao {
  action?: string;
  type?: string;
  payload?: EnvelopeDeAprovacao;
  old_record?: Record<string, unknown> | null;
}

function isApprovalDelivery(value: unknown): value is ApprovalDelivery {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  const payload = row.payload as Record<string, unknown> | null;
  return typeof row.id === "string" && uuid.test(row.id)
    && typeof row.lease_token === "string" && uuid.test(row.lease_token)
    && (row.channel === "slack" || row.channel === "email")
    && typeof row.destination === "string" && row.destination.length > 0 && row.destination.length <= 2048
    && !!payload && typeof payload.requester_name === "string"
    && payload.requester_name.length > 0 && payload.requester_name.length <= 200
    && typeof payload.reason === "string" && payload.reason.length <= 4000
    && typeof payload.amount === "number" && Number.isFinite(payload.amount) && payload.amount >= 0
    && (payload.event_kind === undefined || payload.event_kind === "request_created" || payload.event_kind === "escalated_to_board");
}

serve(withStructuredLogging("sicoob-approval-notifications", async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  // PLC-38: entrada de webhook de terceiro com teto por IP (check_rate_limit).
  const limitado = await guardPublicEndpoint(req, "sicoob-approval-notifications", publicEndpointBudgets.webhook);
  if (limitado) return limitado;
  const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
  if (req.method !== "POST") return json({ error: "metodo_nao_permitido" }, 405);
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const workerSecret = Deno.env.get("SICOOB_APPROVAL_WORKER_SECRET");
  if (!serviceKey || !workerSecret) return json({ error: "servico_nao_configurado" }, 503);
  if (req.headers.get("Authorization") !== `Bearer ${workerSecret}`) return json({ error: "credencial_do_worker_necessaria" }, 401);
  try {
    // Validação depois do teto por IP e da credencial do worker: quem não
    // apresenta o segredo recebe 401 e não aprende a forma do corpo.
    const contrato = await parseContractBody<EventoDeNotificacao>(
      req,
      z,
      EDGE_CONTRACTS["sicoob-approval-notifications"],
      {
        corsHeaders: { ...corsHeaders, "Cache-Control": "no-store" },
        legacyMessages: EDGE_CONTRACT_LEGACY_MESSAGES["sicoob-approval-notifications"],
      },
    );
    if (!contrato.ok) return contrato.response;
    const event = contrato.data;
    const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", serviceKey);
    let requestId: string | null = null;
    if (event?.action !== 'process_queue') {
      const payload = event?.payload ?? event;
      if (event?.type !== 'INSERT' || (payload?.schema && payload.schema !== 'public') || payload?.table !== 'sicoob_approval_requests' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(payload?.record?.id ?? '')) {
        return json({ error: "evento_invalido" }, 400);
      }
      requestId = payload.record?.id ?? null;
      const { data, error } = await supabase.from('sicoob_approval_requests').select('id').eq('id', requestId).maybeSingle();
      if (error) throw error;
      if (!data) return json({ error: 'solicitacao_nao_encontrada' }, 404);
      const queued = await supabase.rpc('enqueue_sicoob_approval_notifications', { p_request_id: requestId });
      if (queued.error) throw queued.error;
    }
    // Reserva uma mensagem de cada vez: não deixa leases vencerem esperando o lote.
    const startedAt = Date.now();
    const invocation = { delivered: 0, retry: 0, uncertain: 0, failed: 0 };
    for (let index = 0; index < 5 && Date.now() - startedAt < 35_000; index++) {
      const claimed = await supabase.rpc('claim_sicoob_approval_delivery', { p_request_id: requestId });
      if (claimed.error) throw claimed.error;
      if (!Array.isArray(claimed.data)) throw new Error('Contrato de reserva inválido');
      const rawDelivery = claimed.data[0];
      const delivery = isApprovalDelivery(rawDelivery) ? rawDelivery : undefined;
      if (rawDelivery && !delivery) {
        const invalid = rawDelivery as Record<string, unknown>;
        const finished = await supabase.rpc('finish_sicoob_approval_delivery', {
          p_id: invalid.id, p_lease_token: invalid.lease_token, p_outcome: 'failed',
          p_error_code: 'invalid_delivery_contract', p_provider_id: null,
        });
        if (finished.error || finished.data !== true) return json({ error: 'contrato_de_entrega_invalido' }, 503);
        invocation.failed++;
        continue;
      }
      if (!delivery) break;
      const result = await deliverApprovalNotification(delivery);
      const finished = await supabase.rpc('finish_sicoob_approval_delivery', {
        p_id: delivery.id, p_lease_token: delivery.lease_token, p_outcome: result.outcome,
        p_error_code: result.errorCode ?? null, p_provider_id: result.providerId ?? null,
      });
      if (finished.error || finished.data !== true) return json({ error: 'confirmacao_de_entrega_indisponivel' }, 503);
      invocation[result.outcome]++;
    }
    const { data: summary, error } = await supabase.rpc('get_sicoob_approval_delivery_summary', { p_request_id: requestId });
    if (error || !summary || !['delivered','pending','uncertain','failed','cancelled'].every(key => Number.isInteger(summary[key]) && summary[key] >= 0)) throw new Error('Resumo indisponível');
    const total = Object.values(summary as Record<string, number>).reduce((sum, value) => sum + value, 0);
    if (requestId && total === 0) return json({ error: 'nenhum_destino_configurado', ...summary }, 503);
    const hasCurrentFailure = invocation.uncertain > 0 || invocation.failed > 0;
    const hasRelevantFailure = requestId
      ? summary.uncertain || summary.failed || (summary.cancelled && !summary.delivered)
      : hasCurrentFailure;
    const status = hasRelevantFailure
      ? 503 : summary.pending ? 202 : 200;
    return new Response(JSON.stringify({ success: status === 200, invocation, ...summary }), {
      status,
      headers: contractResponseHeaders(contrato.version, { ...corsHeaders, "Cache-Control": "no-store" }),
    });
  } catch {
    return json({ error: "notificacao_indisponivel" }, 503);
  }
}));
