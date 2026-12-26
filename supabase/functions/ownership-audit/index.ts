import { getCorsHeaders } from "../_shared/cors.ts";
import { requireInternalService } from "../_shared/internal-service-auth.ts";
import { authorize } from "../_shared/authorize.ts";
/**
 * ownership-audit — executa a varredura de propriedade de registros.
 *
 * Invocada via cron diário (pg_cron + pg_net) ou manualmente por admin.
 * Usa a service_role para bypassar RLS na invocação da RPC. A RPC em si
 * (`audit_ownership_orphans`) verifica permissão internamente quando
 * chamada por usuário autenticado.
 */
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { castRpcResult } from "../_shared/supabase-client-adapter.ts";
import { guardPublicEndpoint, publicEndpointBudgets } from "../_shared/public-endpoint-guard.ts";
import { createStructuredLogger } from "../_shared/structured-logger.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";
import { contractResponseHeaders, parseContractBody } from "../_shared/contract-envelope.ts";
import { EDGE_CONTRACT_LEGACY_MESSAGES, EDGE_CONTRACTS } from "../_shared/edge-contracts.ts";
import { z } from "../_shared/zod-validate.ts";

interface CorpoOwnershipAudit {
  triggered_by?: unknown;
}


Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  const json = criarJson(corsHeaders);
  const requestId = getOrCreateRequestId(req);
  const log = createStructuredLogger({ fn: "ownership-audit", requestId, req });
  if (req.method === "OPTIONS") return new Response(null, { headers: getCorsHeaders(req) });

  // PLC-38: sonda de liveness com teto alto por IP (check_rate_limit).
  const limitado = await guardPublicEndpoint(req, "ownership-audit", publicEndpointBudgets.probe);
  if (limitado) return limitado;
  if (req.method !== "POST") return json({ error: "metodo_nao_permitido" }, 405);
  // DOC-30: autorizacao mista. O cron (pg_net) chega com o segredo interno;
  // o botao "Executar auditoria agora" chega com o JWT de um admin/dev.
  // Antes so o segredo era aceito, entao a UI nunca conseguia disparar.
  const denied = await requireInternalService(req);
  if (denied) {
    const autorizado = await authorize(req, { requireRole: "dev", enforceServerSide: true });
    if (!autorizado.ok) return autorizado.response;
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
      return json({ error: "missing_env" }, 500);
    }

    // Contrato depois do rate limit e da autorizacao mista (cron ou dev): quem
    // nao passou por eles nao aprende a forma do corpo. `allowEmptyBody` porque
    // o cron chama sem corpo e o default "cron" ja cobria isso.
    const contrato = await parseContractBody<CorpoOwnershipAudit>(
      req,
      z,
      EDGE_CONTRACTS["ownership-audit"],
      {
        corsHeaders,
        requestId,
        allowEmptyBody: true,
        legacyMessages: EDGE_CONTRACT_LEGACY_MESSAGES["ownership-audit"],
      },
    );
    if (!contrato.ok) return contrato.response;
    let triggeredBy = "cron";
    if (typeof contrato.data.triggered_by === "string") triggeredBy = contrato.data.triggered_by;

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const t0 = Date.now();
    const { data: reportId, error } = await castRpcResult<{
      data: string | null;
      error: { message: string } | null;
    }>(admin.rpc("audit_ownership_orphans", {
      _triggered_by: triggeredBy,
    }));
    if (error) {
      log.error("ownership_audit_rpc_failed", { err: (error as { message?: string })?.message });
      return json({ error: "erro_interno" }, 500);
    }

    const { data: report, error: fetchErr } = await admin
      .from("ownership_audit_reports")
      .select("*")
      .eq("id", reportId)
      .single();

    if (fetchErr) {
      log.error("ownership_audit_report_fetch_failed", { err: fetchErr });
      return json(
        { report_id: reportId, warning: "report saved but fetch failed" },
        200,
        contractResponseHeaders(contrato.version),
      );
    }

    log.info("ownership_audit_done", {
      duration_ms: Date.now() - t0,
      triggered_by: triggeredBy,
      total_tables_scanned: report.total_tables_scanned,
      total_issues_found: report.total_issues_found,
    });

    return json({
      ok: true,
      report_id: reportId,
      summary: {
        generated_at: report.generated_at,
        total_tables_scanned: report.total_tables_scanned,
        total_issues_found: report.total_issues_found,
        null_owner_count: report.null_owner_count,
        missing_user_count: report.missing_user_count,
        duration_ms: report.duration_ms,
        affected_tables: (report.details as unknown[]).length,
        rls_gaps_count: report.rls_gaps_count ?? 0,
        rls_tables_with_gaps: Array.isArray(report.rls_coverage) ? report.rls_coverage.length : 0,
      },
      details: report.details,
      rls_coverage: report.rls_coverage ?? [],
    }, 200, contractResponseHeaders(contrato.version));
  } catch (e) {
    log.error("ownership_audit_uncaught", { err: e });
    return json({ error: "erro_interno" }, 500);
  }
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
function criarJson(corsHeaders: Record<string, string>) {
  return (body: unknown, status = 200, extras: Record<string, string> = {}) => {
    return new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json", ...extras },
    });
  };
}
