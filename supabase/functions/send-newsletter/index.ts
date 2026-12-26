import { getCorsHeaders } from "../_shared/cors.ts";
import { authorize } from "../_shared/authorize.ts";
import { contractResponseHeaders, parseContractBody } from "../_shared/contract-envelope.ts";
import { EDGE_CONTRACT_LEGACY_MESSAGES, EDGE_CONTRACTS } from "../_shared/edge-contracts.ts";
import { z } from "../_shared/zod-validate.ts";
import { withStructuredLogging } from "../_shared/structured-logger.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { deliverTransactionalEmail } from "../send-transactional-email/deliver.ts";
import { parseNewsletterPayload, renderNewsletterHtml } from "./newsletter-mail.ts";

/**
 * Disparo de newsletter para a lista de assinantes (ADM-03).
 *
 * Antes deste endpoint a tela `/admin/newsletter` so gerenciava a lista: nao
 * existia caminho para enviar nada, entao "campanha" e "newsletter" no menu
 * levavam a telas sem a funcao que o nome promete.
 *
 * Regras:
 * - assunto e mensagem vem em texto puro e o HTML e montado aqui (escape);
 * - o lote e limitado por chamada para nao estourar o rate limit do provedor;
 * - quem cancelou a inscricao (`is_active = false`) so recebe se pedido;
 * - o mesmo chamador tem teto por hora (`check_rate_limit`), porque a lista e
 *   de clientes reais e um clique duplo nao pode virar campanha duplicada.
 */

const ENDPOINT = "send-newsletter";
const MAX_SENDS_PER_HOUR = 5;

/**
 * Forma que o handler lê. `parseNewsletterPayload` continua sendo quem recusa
 * (com os textos de sempre), então a v1 do contrato não impõe tipo a nada.
 */
interface CorpoDeNewsletter {
  subject?: unknown;
  message?: unknown;
  includeInactive?: unknown;
  batchSize?: unknown;
  [key: string]: unknown;
}

function criarJsonRes(corsHeaders: Record<string, string>) {
  return (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
}

serve(withStructuredLogging(ENDPOINT, async (req) => {
  const corsHeaders = getCorsHeaders(req);
  const jsonRes = criarJsonRes(corsHeaders);

  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonRes({ error: "method_not_allowed" }, 405);

  const auth = await authorize(req, { requireRole: "supervisor", enforceServerSide: true });
  if (!auth.ok) return auth.response;

  const { supabaseAdmin, user } = auth;

  // Contrato depois do authorize() de propósito: quem não é supervisor recebe a
  // recusa dele e não aprende a forma do corpo.
  const contrato = await parseContractBody<CorpoDeNewsletter>(
    req,
    z,
    EDGE_CONTRACTS["send-newsletter"],
    {
      corsHeaders,
      legacyMessages: EDGE_CONTRACT_LEGACY_MESSAGES["send-newsletter"],
    },
  );
  if (!contrato.ok) return contrato.response;
  const raw: unknown = contrato.data;
  const sucesso = (body: unknown) =>
    new Response(JSON.stringify(body), {
      status: 200,
      headers: contractResponseHeaders(contrato.version, corsHeaders),
    });

  const parsed = parseNewsletterPayload(raw);
  if (!parsed.ok) return jsonRes({ error: parsed.error }, 400);
  const payload = parsed.value;

  const { data: budgetRow, error: budgetError } = await supabaseAdmin.rpc("check_rate_limit", {
    _identifier: `user:${user.id}`,
    _endpoint: ENDPOINT,
    _max_requests: MAX_SENDS_PER_HOUR,
    _window_seconds: 3600,
    _block_duration_seconds: 900,
  });
  if (budgetError) return jsonRes({ error: "rate_limit_indisponivel", detail: budgetError.message }, 503);
  if (budgetRow && budgetRow.allowed === false) {
    return jsonRes({ error: "muitos_disparos", retry_after_seconds: budgetRow.retry_after_seconds ?? 900 }, 429);
  }

  let query = supabaseAdmin
    .from("newsletter_subscribers")
    .select("id, email, full_name, is_active")
    .order("created_at", { ascending: true })
    .limit(payload.batchSize);
  if (!payload.includeInactive) query = query.eq("is_active", true);

  const { data: subscribers, error: listError } = await query;
  if (listError) return jsonRes({ error: "falha_ao_ler_assinantes", detail: listError.message }, 500);

  const recipients = (subscribers ?? []) as Array<{ id: string; email: string; full_name: string | null }>;
  if (recipients.length === 0) {
    return sucesso({ ok: true, total: 0, sent: 0, failed: 0, remaining: 0, failures: [] });
  }

  const failures: Array<{ email: string; errorCode: string }> = [];
  let sent = 0;

  // Lotes pequenos: o provedor limita requisicoes por segundo e uma rajada de
  // centenas de chamadas simultaneas derruba o disparo inteiro.
  const CHUNK = 10;
  for (let index = 0; index < recipients.length; index += CHUNK) {
    const chunk = recipients.slice(index, index + CHUNK);
    const results = await Promise.all(chunk.map(async (recipient) => {
      const result = await deliverTransactionalEmail({
        eventType: "newsletter",
        recipientEmail: recipient.email,
        recipientName: recipient.full_name ?? undefined,
        subject: payload.subject,
        html: renderNewsletterHtml(payload, recipient.full_name ?? undefined),
      });
      return { recipient, result };
    }));

    for (const { recipient, result } of results) {
      if (result.accepted) {
        sent++;
      } else {
        failures.push({ email: recipient.email, errorCode: result.errorCode ?? "erro_desconhecido" });
      }
    }
  }

  const { count: pendingCount } = await supabaseAdmin
    .from("newsletter_subscribers")
    .select("id", { count: "exact", head: true })
    .eq("is_active", true);

  return sucesso({
    ok: failures.length === 0,
    total: recipients.length,
    sent,
    failed: failures.length,
    remaining: Math.max((pendingCount ?? 0) - sent, 0),
    failures: failures.slice(0, 20),
  });
}));
