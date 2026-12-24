// PLC-36: logger estruturado SSOT, que injeta `request_id` em cada log.
import { withStructuredLogging } from '../_shared/structured-logger.ts';
// webhook-inbound: receives external webhooks at /webhook-inbound?slug=<slug>
// Validates HMAC signature using the secret stored in env (referenced by the
// endpoint row), records every event in inbound_webhook_events.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { crypto } from "https://deno.land/std@0.224.0/crypto/mod.ts";
import { encodeHex } from "https://deno.land/std@0.224.0/encoding/hex.ts";
import { decodeLimitedBody, readLimitedBody } from "../_shared/read-limited-body.ts";
import { resolveCredential } from "../_shared/credentials.ts";
import { guardPublicEndpoint, publicEndpointBudgets } from "../_shared/public-endpoint-guard.ts";
import {
  decideInbound,
  isValidSlug,
  MAX_PAYLOAD_BYTES,
  parsePayloadSafely,
} from "./inbound-policy.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-signature-256, x-event, x-request-id, traceparent",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

async function hmacSign(payload: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return encodeHex(new Uint8Array(sig));
}

Deno.serve(withStructuredLogging("webhook-inbound", async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  // PLC-38: entrada de webhook de terceiro com teto por IP (check_rate_limit).
  const limitado = await guardPublicEndpoint(req, "webhook-inbound", publicEndpointBudgets.webhook);
  if (limitado) return limitado;

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  try {
    const url = new URL(req.url);
    const slug = url.searchParams.get("slug")
      || url.pathname.split("/").filter(Boolean).pop()
      || "";
    if (!slug) {
      return new Response(JSON.stringify({ error: "slug ausente" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!isValidSlug(slug)) {
      return new Response(JSON.stringify({ error: "slug inválido" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const contentLength = Number(req.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > MAX_PAYLOAD_BYTES) {
      return new Response(JSON.stringify({ error: "payload excede o limite de 1 MiB" }), {
        status: 413, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: endpoint, error: endpointError } = await supabase
      .from("inbound_webhook_endpoints")
      .select("*")
      .eq("slug", slug)
      .eq("active", true)
      .maybeSingle();
    if (endpointError) throw endpointError;
    if (!endpoint) {
      return new Response(JSON.stringify({ error: "endpoint não encontrado" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const requestBody = await readLimitedBody(req.body, MAX_PAYLOAD_BYTES);
    if (requestBody.truncated) {
      return new Response(JSON.stringify({ error: "payload excede o limite de 1 MiB" }), {
        status: 413, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const rawBody = decodeLimitedBody(requestBody);
    const signatureHeader = req.headers.get("x-signature-256")
      || req.headers.get("x-webhook-signature")
      || "";
    const eventType = req.headers.get("x-event") || "unknown";
    const sourceIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;

    // EDG-16: o segredo tambem vem do banco primeiro. Antes so o ambiente da
    // edge era consultado, logo um segredo cadastrado no portal
    // (`integration_credentials`, tela /admin/conexoes) nunca era encontrado e
    // TODO evento chegava com `signature_valid = false`. A recusa ja era
    // fail-closed (`accepted = signatureValid && eventAllowed`), entao o efeito
    // era o endpoint rejeitar tudo em silencio.
    const refDoSegredo = typeof endpoint.hmac_secret_ref === "string"
      ? endpoint.hmac_secret_ref.trim()
      : "";
    const secret = refDoSegredo === ""
      ? null
      : (await resolveCredential(refDoSegredo)).value;
    const expectedHex = secret ? await hmacSign(rawBody, secret) : null;
    const decision = decideInbound({
      endpoint,
      secret,
      signatureHeader,
      expectedHex,
      eventType,
    });
    const { signatureValid, eventAllowed, accepted, status: rejectionStatus, error: decisionError } = decision;

    const parsedPayload = parsePayloadSafely(rawBody);

    const { error: eventError } = await supabase.from("inbound_webhook_events").insert({
      endpoint_id: endpoint.id,
      event_type: eventType,
      payload: parsedPayload,
      signature_valid: signatureValid,
      processed: accepted,
      source_ip: sourceIp,
      error: decisionError,
    });
    // Não confirme o recebimento ao emissor se o evento não foi duravelmente registrado.
    // Isso permite que o mecanismo de retry do emissor recupere a entrega.
    if (eventError) throw eventError;

    // Incremento atômico via função SQL para evitar race condition
    // em leituras simultâneas do mesmo endpoint (A-025).
    const { error: metricsError } = await supabase.rpc("increment_webhook_endpoint_metrics", {
      p_id: endpoint.id,
      p_received_at: new Date().toISOString(),
      p_invalid: !accepted,
    });
    if (metricsError) console.error("Falha ao atualizar métricas do webhook:", metricsError.message);

    if (!accepted) {
      const mensagem = signatureValid
        ? "Evento não permitido"
        : "Assinatura inválida";
      return new Response(JSON.stringify({ error: mensagem }), {
        status: rejectionStatus, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ ok: true, received: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro";
    return new Response(JSON.stringify({ error: msg }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}));
