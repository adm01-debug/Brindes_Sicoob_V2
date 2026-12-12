// inbound-webhook-processor (EDG-17): fecha o fluxo do webhook de entrada.
//
// O `webhook-inbound` aceita o evento (assinatura + allowlist) e o guarda em
// `inbound_webhook_events`. Antes daqui, nada acontecia depois disso. Este
// processador reivindica o evento com lease (`claim_inbound_webhook_events`),
// roteia (`router.ts`) e entrega ao destino interno pela mesma fila do
// `webhook-dispatcher` — que já tem retry, breaker e log. O evento só sai de
// 'pending' quando a entrega foi aceita pela fila (ou foi ignorado com motivo).
import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { requireInternalService } from "../_shared/internal-service-auth.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";
import { createStructuredLogger } from "../_shared/structured-logger.ts";
import { routeInboundEvent } from "../webhook-inbound/router.ts";

const LOTE_PADRAO = 20;
const MAX_TENTATIVAS_PADRAO = 5;

interface EventoReivindicado {
  id: string;
  endpoint_id: string | null;
  event_type: string | null;
  payload: unknown;
  source_system: string | null;
  handler_attempts: number;
}

function json(body: unknown, status: number, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

/** Erro do destino que não volta na próxima tentativa (payload, validação). */
class ErroDefinitivo extends Error {}

async function entregar(
  evento: EventoReivindicado,
  targetEvent: string,
  urlBase: string,
  segredo: string,
): Promise<void> {
  const resposta = await fetch(`${urlBase}/functions/v1/webhook-dispatcher`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-sicoob-internal-secret": segredo,
    },
    body: JSON.stringify({
      event: targetEvent,
      payload: {
        origem: "webhook-inbound",
        evento_id: evento.id,
        endpoint_id: evento.endpoint_id,
        event_type: evento.event_type,
        recebido_em_payload: evento.payload,
      },
    }),
  });

  if (resposta.ok) return;

  const texto = (await resposta.text().catch(() => "")).slice(0, 500);
  if (resposta.status >= 400 && resposta.status < 500) {
    throw new ErroDefinitivo(`webhook-dispatcher ${resposta.status}: ${texto}`);
  }
  throw new Error(`webhook-dispatcher ${resposta.status}: ${texto}`);
}

Deno.serve(async (req) => {
  const headers = getCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response(null, { headers });

  const log = createStructuredLogger({
    fn: "inbound-webhook-processor",
    requestId: getOrCreateRequestId(req),
    req,
  });

  const denied = await requireInternalService(req, "INTERNAL_FUNCTION_SECRET");
  if (denied) return denied;

  const urlBase = Deno.env.get("SUPABASE_URL")!;
  const segredo = Deno.env.get("INTERNAL_FUNCTION_SECRET")!;
  const supabase = createClient(urlBase, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  const body = await req.json().catch(() => ({}));
  const lote = Number.isInteger(body?.limit) ? Number(body.limit) : LOTE_PADRAO;
  const maxTentativas = Number.isInteger(body?.max_attempts)
    ? Number(body.max_attempts)
    : MAX_TENTATIVAS_PADRAO;

  const { data: reivindicados, error: claimError } = await supabase.rpc("claim_inbound_webhook_events", {
    p_limit: lote,
    p_lease_seconds: 120,
    p_max_attempts: maxTentativas,
  });
  if (claimError) return json({ error: claimError.message }, 500, headers);

  const eventos = (reivindicados ?? []) as EventoReivindicado[];
  const resultado = { recebidos: eventos.length, encaminhados: 0, ignorados: 0, falharam: 0 };

  for (const evento of eventos) {
    const decisao = routeInboundEvent({
      sourceSystem: evento.source_system,
      eventType: evento.event_type,
      payload: evento.payload,
    });

    let outcome: "handled" | "skipped" | "failed" = "failed";
    let handler = "router";
    let motivo: string | null = null;

    if (decisao.action === "skip") {
      outcome = "skipped";
      motivo = decisao.reason;
    } else {
      try {
        await entregar(evento, decisao.targetEvent, urlBase, segredo);
        outcome = "handled";
        handler = `webhook-dispatcher:${decisao.targetEvent}`;
      } catch (err) {
        motivo = err instanceof Error ? err.message : "falha_desconhecida";
        // 4xx do destino não melhora com reenvio: encerra e deixa o motivo para diagnóstico.
        if (err instanceof ErroDefinitivo) outcome = "skipped";
      }
    }

    const { error: finishError } = await supabase.rpc("finish_inbound_webhook_event", {
      p_event_id: evento.id,
      p_outcome: outcome,
      p_handler: handler,
      p_error: motivo,
    });
    if (finishError) {
      log.error("event_finish_failed", { event_id: evento.id, error: finishError.message });
      resultado.falharam += 1;
      continue;
    }

    if (outcome === "handled") resultado.encaminhados += 1;
    else if (outcome === "skipped") resultado.ignorados += 1;
    else resultado.falharam += 1;
  }

  return json({ ok: true, ...resultado }, 200, headers);
});