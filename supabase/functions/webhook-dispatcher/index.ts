// PLC-36: logger estruturado SSOT, que injeta `request_id` em cada log.
import { withStructuredLogging } from '../_shared/structured-logger.ts';
// webhook-dispatcher: dispatches an event to all active outbound_webhooks
// subscribed to that event. HMAC signs payload with webhook secret. Retries
// with backoff and logs each attempt to webhook_deliveries.
// Called publicly from DB triggers (no JWT) — but only acts on events
// declared in outbound_webhooks rows that the admin created.
// Also delivers the same events to the active destinations of `webhook_configs`
// (painel Notificações em /admin/conexoes), logging each attempt in webhook_logs.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { crypto } from "https://deno.land/std@0.224.0/crypto/mod.ts";
import { encodeHex } from "https://deno.land/std@0.224.0/encoding/hex.ts";
import { z } from "https://deno.land/x/zod@v3.23.8/mod.ts";
import { getCorsHeaders, handleCorsPreflightIfNeeded } from "../_shared/cors.ts";
import { authorize } from "../_shared/authorize.ts";
import { requireInternalService } from "../_shared/internal-service-auth.ts";
import { guardPublicEndpoint, publicEndpointBudgets } from "../_shared/public-endpoint-guard.ts";
import { fetchExternal } from "../_shared/external-fetch.ts";
import { decodeLimitedBody, readLimitedBody } from "../_shared/read-limited-body.ts";
import { decidirAssinatura, validateWebhookDispatchModes } from "../_shared/webhook-dispatcher-contract.ts";
import { classificarErro, registrarMetricaDeEntrega } from "./delivery-metrics.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";
import { resolveCredential } from "../_shared/credentials.ts";
import {
  backoffDelayMs,
  breakerReason,
  buildDeliveryBody,
  buildDeliveryHeaders,
  decideBreaker,
  resolveRetryPolicy,
} from "./dispatch-policy.ts";
import {
  COLUNAS_DESTINO,
  despacharParaDestinos,
  entregarParaDestino,
  type DestinoNotificacao,
  type EntregaDeps,
  type LeituraDeDestinos,
  type RegistroDeEntrega,
} from "./notification-configs.ts";

/**
 * EDG-16: resolve o segredo no banco primeiro e entrega a decisao ao contrato.
 *
 * `resolveCredential` consulta `integration_credentials` (o que a tela
 * /admin/conexoes grava) antes do ambiente da edge. A regra de "pode entregar?"
 * fica em `decidirAssinatura`, que e pura e tem teste proprio.
 */
async function resolverSegredoDeAssinatura(secretRef: string | null | undefined) {
  const ref = typeof secretRef === "string" ? secretRef.trim() : "";
  const resolvido = ref === "" ? null : (await resolveCredential(ref)).value;
  return decidirAssinatura(secretRef, resolvido);
}

const BodySchema = z.object({
  event: z.string().min(1),
  payload: z.unknown().optional(),
  // Replay mode: re-deliver a single failed delivery by id
  replay_delivery_id: z.string().uuid().optional(),
  // Internal SQL retry: restrict redelivery to the webhook that failed and
  // continue its attempt counter instead of fanning out to every subscriber.
  target_webhook_id: z.string().uuid().optional(),
  retry_after_attempt: z.number().int().min(0).max(4).optional(),
  // Test mode (Onda 13 #9): dispatch to a specific webhook, no metrics, no breaker, no DB log
  test_mode: z.boolean().optional(),
  test_webhook_id: z.string().uuid().optional(),
  // Test mode for a `webhook_configs` destination: logs in webhook_logs, no counters/breaker.
  test_config_id: z.string().uuid().optional(),
});

// Circuit breaker: ver dispatch-policy.ts (CIRCUIT_BREAKER_THRESHOLD).
const MAX_RESPONSE_BODY_BYTES = 16_384;

async function hmacSign(payload: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return encodeHex(new Uint8Array(sig));
}

async function payloadHash(payload: string): Promise<string> {
  const data = new TextEncoder().encode(payload);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return encodeHex(new Uint8Array(hash));
}

// deno-lint-ignore no-explicit-any
function criarEntregaDeNotificacao(supabase: any): { deps: EntregaDeps; leitura: LeituraDeDestinos } {
  const deps: EntregaDeps = {
    banco: {
      async gravarLog(linha) {
        const { error } = await supabase.from("webhook_logs").insert(linha);
        if (error) throw new Error(error.message);
      },
      async registrarEntrega(id, sucesso, limite) {
        const { data, error } = await supabase.rpc("registrar_entrega_webhook_config", {
          p_id: id,
          p_sucesso: sucesso,
          p_limite: limite,
        });
        if (error) {
          console.error("[webhook-dispatcher] falha ao registrar entrega em webhook_configs", error.message);
          return null;
        }
        return (data ?? null) as RegistroDeEntrega | null;
      },
    },
    async enviar(url, init) {
      const res = await fetchExternal(url, init);
      const limitado = await readLimitedBody(res.body, MAX_RESPONSE_BODY_BYTES);
      return { status: res.status, ok: res.ok, texto: decodeLimitedBody(limitado) };
    },
    resolverAssinatura: resolverSegredoDeAssinatura,
    assinar: hmacSign,
    esperar: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    agora: () => new Date(),
  };
  const leitura: LeituraDeDestinos = {
    async ativosDoEvento(evento) {
      const { data, error } = await supabase
        .from("webhook_configs")
        .select(COLUNAS_DESTINO)
        .eq("is_active", true)
        .contains("events", [evento]);
      if (error) throw new Error(error.message);
      return (data ?? []) as DestinoNotificacao[];
    },
  };
  return { deps, leitura };
}

Deno.serve(withStructuredLogging("webhook-dispatcher", async (req) => {
  const preflight = handleCorsPreflightIfNeeded(req);
  if (preflight) return preflight;
  const corsHeaders = getCorsHeaders(req);
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // PLC-38: entrada publica com teto por IP (check_rate_limit).
  const limitado = await guardPublicEndpoint(req, "webhook-dispatcher", publicEndpointBudgets.webhook);
  if (limitado) return limitado;

  // Entrega aos destinos de notificação em curso: o `finally` aguarda mesmo no caminho de erro,
  // para a tarefa não ficar órfã quando o runtime encerra a requisição.
  let destinosEmCurso: Promise<unknown[]> = Promise.resolve([]);
  try {
    const parsed = BodySchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) {
      return new Response(JSON.stringify({ error: "Invalid body" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    let { event, payload } = parsed.data;
    const {
      replay_delivery_id,
      target_webhook_id,
      retry_after_attempt,
      test_mode,
      test_webhook_id,
      test_config_id,
    } = parsed.data;

    const modeError = validateWebhookDispatchModes(parsed.data);
    if (modeError) {
      return new Response(JSON.stringify({ error: modeError }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Disparos operacionais são exclusivos de cron/Edge por segredo dedicado.
    // Teste e replay podem causar efeitos externos e por isso exigem supervisor.
    if (test_mode || replay_delivery_id) {
      const auth = await authorize(req, { requireRole: "supervisor", enforceServerSide: true });
      if (!auth.ok) return auth.response;
    } else {
      const denied = await requireInternalService(req, "WEBHOOK_DISPATCHER_SECRET");
      if (denied) return denied;
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Test mode for a webhook_configs destination: single-shot, signed, logged in
    // webhook_logs; does not touch counters nor the breaker.
    if (test_mode && test_config_id) {
      if (test_webhook_id) {
        return new Response(JSON.stringify({ error: "test_webhook_id e test_config_id são exclusivos" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const { data: destino, error: destinoErr } = await supabase
        .from("webhook_configs")
        .select(COLUNAS_DESTINO)
        .eq("id", test_config_id)
        .maybeSingle();
      if (destinoErr || !destino) {
        return new Response(JSON.stringify({ error: "Destino não encontrado" }), {
          status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const { deps } = criarEntregaDeNotificacao(supabase);
      const inicio = Date.now();
      const resultado = await entregarParaDestino(deps, destino as DestinoNotificacao, event, payload, { teste: true });
      return new Response(JSON.stringify({
        ok: true,
        test_mode: true,
        config_id: test_config_id,
        status_code: resultado.status_code,
        latency_ms: Date.now() - inicio,
        success: resultado.status === "success",
        ...(resultado.error ? { error: resultado.error } : {}),
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Test mode (Onda 13 #9): single-shot, no retries, no DB write, no breaker
    if (test_mode) {
      if (!test_webhook_id) {
        return new Response(JSON.stringify({ error: "test_webhook_id obrigatório em test_mode" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const { data: hook, error: hookErr } = await supabase
        .from("outbound_webhooks")
        .select("id, name, url, secret_ref")
        .eq("id", test_webhook_id)
        .maybeSingle();
      if (hookErr || !hook) {
        return new Response(JSON.stringify({ error: "Webhook não encontrado" }), {
          status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const bodyJson = buildDeliveryBody({
        event,
        payload,
        timestamp: new Date().toISOString(),
        testMode: true,
      });
      const headers: Record<string, string> = buildDeliveryHeaders({
        event,
        webhookId: hook.id,
        testMode: true,
      });
      const assinatura = await resolverSegredoDeAssinatura(hook.secret_ref);
      if (assinatura.erro) {
        return new Response(JSON.stringify({
          ok: false,
          test_mode: true,
          webhook_id: hook.id,
          error: assinatura.erro,
        }), { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      if (assinatura.segredo) {
        headers["X-Signature-256"] = "sha256=" + await hmacSign(bodyJson, assinatura.segredo);
      }
      const start = Date.now();
      try {
        const res = await fetchExternal(hook.url, { method: "POST", headers, body: bodyJson });
        const respText = (await res.text()).slice(0, 4000);
        return new Response(JSON.stringify({
          ok: true,
          test_mode: true,
          webhook_id: hook.id,
          status_code: res.status,
          latency_ms: Date.now() - start,
          response_body: respText,
          success: res.ok,
        }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      } catch (err) {
        return new Response(JSON.stringify({
          ok: true,
          test_mode: true,
          webhook_id: hook.id,
          status_code: null,
          latency_ms: Date.now() - start,
          error: err instanceof Error ? err.message : "Erro de rede",
          success: false,
        }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
    }

    // Replay mode: load the original delivery and re-target only its webhook
    let replayHookId: string | null = null;
    if (replay_delivery_id) {
      const { data: orig, error: origErr } = await supabase
        .from("webhook_deliveries")
        .select("webhook_id, event, payload")
        .eq("id", replay_delivery_id)
        .maybeSingle();
      if (origErr || !orig) {
        return new Response(JSON.stringify({ error: "Delivery não encontrada" }), {
          status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      event = orig.event;
      payload = orig.payload;
      replayHookId = orig.webhook_id;
    }

    // Destinos de notificação (webhook_configs): só no despacho normal. Replay e
    // retentativa por SQL são específicos de um outbound_webhooks. Roda em paralelo
    // aos outbound_webhooks e nunca rejeita (falha vira resultado "failed").
    if (!replayHookId && !target_webhook_id) {
      const { deps, leitura } = criarEntregaDeNotificacao(supabase);
      destinosEmCurso = despacharParaDestinos(deps, leitura, event, payload);
    }

    let hooksQuery = supabase
      .from("outbound_webhooks")
      .select("*")
      .contains("events", [event]);
    if (replayHookId) {
      hooksQuery = hooksQuery.eq("id", replayHookId); // replay ignora active flag
    } else if (target_webhook_id) {
      hooksQuery = hooksQuery.eq("id", target_webhook_id).eq("active", true);
    } else {
      hooksQuery = hooksQuery.eq("active", true);
    }
    const { data: hooks, error } = await hooksQuery;
    if (error) throw error;

    if (!hooks || hooks.length === 0) {
      return new Response(JSON.stringify({ ok: true, dispatched: 0, destinos_notificacao: await destinosEmCurso }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const bodyJson = buildDeliveryBody({
      event,
      payload,
      timestamp: new Date().toISOString(),
    });
    const phash = await payloadHash(bodyJson);
    // VAR-114: correlaciona as tentativas deste evento no painel de observabilidade.
    // Reaproveita o trace do cliente quando veio no header.
    const dispatchRequestId = getOrCreateRequestId(req);
    const payloadBytes = new TextEncoder().encode(bodyJson).byteLength;
    const results: Array<Record<string, unknown>> = [];

    for (const hook of hooks) {
      const policy = resolveRetryPolicy(hook.retry_policy);
      const max = policy.attempts;
      let success = false;
      let attempt = retry_after_attempt ?? 0;

      while (attempt < max && !success) {
        attempt++;
        const attemptStartedAt = Date.now();
        try {
          const headers: Record<string, string> = buildDeliveryHeaders({
            event,
            webhookId: hook.id,
            attempt,
          });
          const assinatura = await resolverSegredoDeAssinatura(hook.secret_ref);
          if (assinatura.erro) {
            // Tentar de novo nao faz o segredo aparecer: registra e encerra as
            // tentativas deste webhook sem entregar nada sem assinatura.
            await supabase.from("webhook_deliveries").insert({
              webhook_id: hook.id, event, payload: payload ?? null, payload_hash: phash,
              status_code: null, response_body_truncated: assinatura.erro.slice(0, 4000),
              attempt, success: false, error_message: assinatura.erro,
            });
            await registrarMetricaDeEntrega(supabase, {
              request_id: dispatchRequestId, source: "outbound_webhook",
              event_type: event, endpoint: hook.url, http_status: null,
              duration_ms: null, attempt, success: false,
              error_class: "SignatureError", error_message: assinatura.erro,
              payload_bytes: payloadBytes,
            });
            attempt = max;
            break;
          }
          if (assinatura.segredo) {
            headers["X-Signature-256"] = "sha256=" + await hmacSign(bodyJson, assinatura.segredo);
          }
          const res = await fetchExternal(hook.url, { method: "POST", headers, body: bodyJson });
          const responseBody = await readLimitedBody(res.body, MAX_RESPONSE_BODY_BYTES);
          const decodedResponse = decodeLimitedBody(responseBody);
          const respText = decodedResponse.slice(0, 4000)
            + (responseBody.truncated || decodedResponse.length > 4000 ? "…[truncado]" : "");

          await supabase.from("webhook_deliveries").insert({
            webhook_id: hook.id,
            event,
            payload: payload ?? null,
            payload_hash: phash,
            status_code: res.status,
            response_body_truncated: respText,
            attempt,
            success: res.ok,
            error_message: res.ok ? null : `HTTP ${res.status}`,
          });
          await registrarMetricaDeEntrega(supabase, {
            request_id: dispatchRequestId, source: "outbound_webhook",
            event_type: event, endpoint: hook.url, http_status: res.status,
            duration_ms: Date.now() - attemptStartedAt, attempt, success: res.ok,
            error_class: res.ok ? null : `Http${res.status}`,
            error_message: res.ok ? null : `HTTP ${res.status}`,
            payload_bytes: payloadBytes,
          });

          if (res.ok) {
            success = true;
            await supabase.from("outbound_webhooks").update({
              last_triggered_at: new Date().toISOString(),
              total_success: (hook.total_success ?? 0) + 1,
              consecutive_failures: 0,
            }).eq("id", hook.id);
            results.push({ webhook_id: hook.id, status: "success", attempt });
          } else if (attempt < max) {
            await new Promise((r) => setTimeout(r, backoffDelayMs(policy, attempt)));
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Erro desconhecido";
          await supabase.from("webhook_deliveries").insert({
            webhook_id: hook.id, event, payload: payload ?? null, payload_hash: phash,
            status_code: null, response_body_truncated: msg.slice(0, 4000),
            attempt, success: false, error_message: msg,
          });
          await registrarMetricaDeEntrega(supabase, {
            request_id: dispatchRequestId, source: "outbound_webhook",
            event_type: event, endpoint: hook.url, http_status: null,
            duration_ms: Date.now() - attemptStartedAt, attempt, success: false,
            error_class: classificarErro(err), error_message: msg,
            payload_bytes: payloadBytes,
          });
          if (attempt < max) {
            await new Promise((r) => setTimeout(r, backoffDelayMs(policy, attempt)));
          }
        }
      }

      if (!success) {
        const breaker = decideBreaker({
          active: Boolean(hook.active),
          consecutiveFailures: hook.consecutive_failures,
          isReplay: Boolean(replayHookId),
        });
        const newConsecutive = breaker.consecutiveFailures;
        const shouldAutoDisable = breaker.autoDisable;
        const updatePayload: Record<string, unknown> = {
          total_failure: (hook.total_failure ?? 0) + 1,
          consecutive_failures: newConsecutive,
        };
        if (shouldAutoDisable) {
          updatePayload.active = false;
          updatePayload.auto_disabled_at = new Date().toISOString();
          updatePayload.auto_disabled_reason = breakerReason(newConsecutive);
        }
        await supabase.from("outbound_webhooks").update(updatePayload).eq("id", hook.id);
        results.push({
          webhook_id: hook.id,
          status: "failed",
          attempts: attempt,
          consecutive_failures: newConsecutive,
          auto_disabled: shouldAutoDisable,
        });
      }
    }

    return new Response(JSON.stringify({
      ok: true,
      dispatched: hooks.length,
      results,
      destinos_notificacao: await destinosEmCurso,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro desconhecido";
    return new Response(JSON.stringify({ error: msg }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } finally {
    await destinosEmCurso.catch(() => undefined);
  }
}));
