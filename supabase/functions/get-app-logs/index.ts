import { createStructuredLogger } from "../_shared/structured-logger.ts";
import { escapeIlikeSearchTerm } from "../_shared/ilike-pattern.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";
import { authorize } from "../_shared/authorize.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { contractResponseHeaders, parseContractBody } from "../_shared/contract-envelope.ts";
import { EDGE_CONTRACT_LEGACY_MESSAGES, EDGE_CONTRACTS } from "../_shared/edge-contracts.ts";
import { z } from "../_shared/zod-validate.ts";

const MAX_LIMIT = 500;

interface CorpoDeLogs {
  severity?: string;
  table_name?: string;
  limit?: number;
  offset?: number;
}

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const requestId = getOrCreateRequestId(req);
  const log = createStructuredLogger({ fn: "get-app-logs", requestId, req });
  log.info("fetch_logs_start");

  try {
    const auth = await authorize(req, { requireRole: "dev", enforceServerSide: true });
    if (!auth.ok) return log.respond(auth.response);
    const supabase = auth.supabaseAdmin;

    // Contrato depois do authorize: 422 de validação para quem não tem papel
    // `dev` revelaria a forma do corpo.
    const contrato = await parseContractBody<CorpoDeLogs>(
      req,
      z,
      EDGE_CONTRACTS["get-app-logs"],
      {
        corsHeaders,
        requestId,
        legacyMessages: EDGE_CONTRACT_LEGACY_MESSAGES["get-app-logs"],
      },
    );
    if (!contrato.ok) return log.respond(contrato.response);
    const body = contrato.data;
    const { severity, table_name } = body;
    const limit = Math.min(Math.max(Number(body.limit) || 100, 1), MAX_LIMIT);
    const offset = Math.max(Number(body.offset) || 0, 0);

    let query = supabase
      .from("query_telemetry")
      .select("*, request_id", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (severity && severity !== "all") {
      query = query.eq("severity", severity);
    }
    if (table_name) {
      // `%` e `_` vindos do filtro viram curinga e ampliam o resultado para
      // muito além do que foi pedido: `_` casa qualquer caractere e `%`
      // qualquer trecho. Escapar mantém o filtro sendo filtro.
      query = query.ilike("table_name", `%${escapeIlikeSearchTerm(table_name)}%`);
    }

    const { data, error, count } = await query;

    if (error) {
      log.error("telemetry_query_failed", { err: error.message });
      throw error;
    }

    log.info("fetch_logs_ok", { count: data?.length, total: count });

    return log.respond(new Response(JSON.stringify({ logs: data, total: count }), {
      headers: contractResponseHeaders(contrato.version, corsHeaders),
      status: 200,
    }));
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    log.error("fetch_logs_failed", { err: message });
    return log.respond(new Response(JSON.stringify({ error: "fetch_logs_failed" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    }));
  }
});
