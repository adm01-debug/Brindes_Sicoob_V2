// outbound-event-worker (EDG-18): drena `outbound_event_queue` para o
// `webhook-dispatcher`.
//
// Por que a fila existe: o trigger antigo fazia `http_post` sincrono dentro da
// transacao comercial — destino lento travava o COMMIT do pedido e destino fora
// do ar perdia o evento no WARNING. Aqui a transacao so grava a linha; esta
// edge, chamada pela cron `outbound-event-worker`, entrega com retry do próprio
// dispatcher e fecha a linha com `finish_outbound_event`, que aplica backoff
// exponencial ou marca `dead` ao esgotar as tentativas.
import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { requireInternalService } from "../_shared/internal-service-auth.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";
import { createStructuredLogger } from "../_shared/structured-logger.ts";
import { parseContractBody } from "../_shared/contract-envelope.ts";
import { EDGE_CONTRACTS, EDGE_CONTRACT_LEGACY_MESSAGES } from "../_shared/edge-contracts.ts";
import { z } from "../_shared/zod-validate.ts";
import {
  classificarExcecao,
  classificarResposta,
  montarCorpo,
  resumirLote,
  type EventoDaFila,
  type ResultadoEntrega,
} from "./worker.ts";

const LOTE_PADRAO = 50;
const LOTE_MAXIMO = 200;
const MAX_CORPO_RESPOSTA = 2_000;

function json(body: unknown, status: number, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

Deno.serve(async (req) => {
  const headers = getCorsHeaders(req);
  const requestId = getOrCreateRequestId(req);
  const log = createStructuredLogger({
    fn: "outbound-event-worker",
    requestId,
    req,
  });

  const denied = await requireInternalService(req, "INTERNAL_FUNCTION_SECRET");
  if (denied) return denied;

  const urlBase = Deno.env.get("SUPABASE_URL")!;
  const segredo = Deno.env.get("INTERNAL_FUNCTION_SECRET")!;
  const supabase = createClient(urlBase, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  const contrato = await parseContractBody<{ limit?: number }>(
    req,
    z,
    EDGE_CONTRACTS["outbound-event-worker"],
    {
      corsHeaders: headers,
      requestId,
      legacyMessages: EDGE_CONTRACT_LEGACY_MESSAGES["outbound-event-worker"],
    },
  );
  if (!contrato.ok) return contrato.response;
  const body = contrato.data;
  const lote = Math.min(
    LOTE_MAXIMO,
    Number.isInteger(body?.limit) ? Number(body.limit) : LOTE_PADRAO,
  );

  const { data: reivindicados, error: claimError } = await supabase.rpc("claim_outbound_events", {
    p_limit: lote,
    p_lease_seconds: 120,
  });
  if (claimError) {
    log.error("claim_failed", { error: claimError.message });
    return json({ error: claimError.message }, 500, headers);
  }

  const eventos = (reivindicados ?? []) as EventoDaFila[];
  const resultados: ResultadoEntrega[] = [];
  let falhasDeRegistro = 0;

  for (const evento of eventos) {
    let resultado: ResultadoEntrega;
    try {
      const resposta = await fetch(`${urlBase}/functions/v1/webhook-dispatcher`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-sicoob-internal-secret": segredo,
        },
        body: montarCorpo(evento),
      });
      const texto = await resposta.text().catch(() => "");
      resultado = classificarResposta(resposta.status, texto.slice(0, MAX_CORPO_RESPOSTA));
    } catch (err) {
      resultado = classificarExcecao(err);
    }
    resultados.push(resultado);

    const { error: finishError } = await supabase.rpc("finish_outbound_event", {
      p_event_id: evento.id,
      p_ok: resultado.ok,
      p_status_code: resultado.status === 0 ? null : resultado.status,
      p_error: resultado.ok ? null : resultado.error,
    });
    if (finishError) {
      // O lease expira e a linha volta sozinha: nao e perda, so atraso.
      log.error("finish_failed", { event_id: evento.id, error: finishError.message });
      falhasDeRegistro += 1;
    }
  }

  const resumo = resumirLote(resultados);
  log.info("lote_processado", { ...resumo, falhas_de_registro: falhasDeRegistro });

  return json({ ok: true, ...resumo, falhas_de_registro: falhasDeRegistro }, 200, headers);
});
