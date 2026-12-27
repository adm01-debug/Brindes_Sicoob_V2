import { getCorsHeaders } from "../_shared/cors.ts";
import { authorize } from "../_shared/authorize.ts";
/**
 * ownership-repair — executa a tentativa de reparo dos órfãos detectados
 * pelo último relatório de `ownership-audit`. Apenas admins/devs.
 *
 * Body JSON:
 *   { report_id?: string, dry_run?: boolean, triggered_by?: string }
 *
 * Retorna o resumo da RPC `repair_ownership_orphans` + os logs gravados.
 */
import { createStructuredLogger } from "../_shared/structured-logger.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";
import { castRpcResult } from "../_shared/supabase-client-adapter.ts";
import { contractResponseHeaders, parseContractBody } from "../_shared/contract-envelope.ts";
import { EDGE_CONTRACTS } from "../_shared/edge-contracts.ts";
import { z } from "../_shared/zod-validate.ts";

interface CorpoOwnershipRepair {
  report_id?: unknown;
  dry_run?: unknown;
  triggered_by?: string | null;
}


type RepairOrphansResult = {
  report_id?: string;
  totals?: Record<string, unknown>;
} & Record<string, unknown>;

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  const json = criarJson(corsHeaders);
  const requestId = getOrCreateRequestId(req);
  const log = createStructuredLogger({ fn: "ownership-repair", requestId, req });
  if (req.method === "OPTIONS") return new Response(null, { headers: getCorsHeaders(req) });

  try {
    const auth = await authorize(req, { requireRole: "supervisor", enforceServerSide: true });
    if (!auth.ok) return auth.response;

    // A RPC também exige admin ou dev. Não aceite supervisor/manager aqui para
    // depois devolver uma falha de banco: o usuário precisa receber 403 claro
    // antes de qualquer tentativa de reparo.
    const { data: privilegedRoles, error: rolesError } = await auth.supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", auth.user.id)
      .in("role", ["admin", "dev"]);
    if (rolesError) return json({ error: "role_lookup_failed" }, 500);
    if (!privilegedRoles?.length) return json({ error: "forbidden" }, 403);

    const userClient = auth.supabaseUser;

    // Contrato depois do `authorize` e da checagem de papel privilegiado: 403
    // antes de 400, para nao revelar a forma do corpo a quem nao pode reparar.
    // `allowEmptyBody` porque chamada sem corpo ja valia (dry run por default).
    // Sem `legacyMessages`: esta funcao nunca teve texto generico de corpo
    // invalido — os erros de hoje sao de autorizacao ou repassam a mensagem do
    // Postgres (index.ts:62, :84).
    const contrato = await parseContractBody<CorpoOwnershipRepair>(
      req,
      z,
      EDGE_CONTRACTS["ownership-repair"],
      { corsHeaders, requestId, allowEmptyBody: true },
    );
    if (!contrato.ok) return contrato.response;
    const body = contrato.data;

    const dryRun = body.dry_run !== false; // default true
    const triggeredBy = (body.triggered_by ?? "manual_admin").slice(0, 64);

    const t0 = Date.now();
    const { data: result, error: rpcErr } = await castRpcResult<{
      data: RepairOrphansResult | null;
      error: { message: string } | null;
    }>(userClient.rpc("repair_ownership_orphans", {
      _report_id: body.report_id ?? null,
      _dry_run: dryRun,
      _triggered_by_label: triggeredBy,
    }));
    if (rpcErr) {
      log.error("ownership_repair_rpc_failed", { err: rpcErr.message });
      return json({ error: rpcErr.message }, 400);
    }

    // Carrega os logs gerados (mesmo report_id e mesmo dry_run, últimos N segundos)
    const reportId = result?.report_id;
    const { data: logs } = await userClient
      .from("ownership_repair_logs")
      .select("*")
      .eq("report_id", reportId!)
      .eq("dry_run", dryRun)
      .gte("created_at", new Date(t0 - 1000).toISOString())
      .order("created_at", { ascending: true });

    log.info(dryRun ? "ownership_repair_dry_run" : "ownership_repair_applied", {
      duration_ms: Date.now() - t0,
      report_id: reportId,
      totals: result?.totals,
    });

    return json({ ok: true, result, logs: logs ?? [] }, 200, contractResponseHeaders(contrato.version));
  } catch (e) {
    log.error("ownership_repair_uncaught", { err: e });
    return json({ error: (e as Error).message }, 500);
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
