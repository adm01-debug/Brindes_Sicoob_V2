import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import { createStructuredLogger } from "../_shared/structured-logger.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";
import { authorize } from "../_shared/authorize.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { requireInternalService } from "../_shared/internal-service-auth.ts";
import { guardPublicEndpoint, publicEndpointBudgets } from "../_shared/public-endpoint-guard.ts";
import {
  avaliarBlocos,
  blocosParaNotificar,
  DEDUPE_ALERTA_MS,
  JANELA_ERROS_MS,
  montarAviso,
  RETENCAO_HISTORICO_DIAS,
} from "./verificacoes.ts";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
);

const FONTE_AVISO = "qa-block-monitor";

Deno.serve(async (req) => {
  const cors = getCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

  const requestId = getOrCreateRequestId(req);
  const log = createStructuredLogger({ fn: "qa-block-monitor", requestId, req });
  log.info("monitor_start");

  // PLC-38: endpoint publico (verify_jwt=false) com teto por IP (check_rate_limit).
  const limitado = await guardPublicEndpoint(req, "qa-block-monitor", publicEndpointBudgets.generic);
  if (limitado) return log.respond(limitado);

  // QA-62: o cron entra por credencial interna; humanos exigem papel dev.
  const recusa = await requireInternalService(req);
  const trigger = recusa === null ? "cron" : "manual";
  let acionadoPor: string | null = null;
  if (recusa !== null) {
    const auth = await authorize(req, { requireRole: "dev", enforceServerSide: true });
    if (!auth.ok) return log.respond(auth.response);
    acionadoPor = auth.user.id;
  }

  try {
    const agora = Date.now();
    const desde = new Date(agora - JANELA_ERROS_MS).toISOString();

    // query_telemetry grava severity ok/slow/very_slow/error (nunca 'critical').
    const [erros, rls, ultima] = await Promise.all([
      supabase.from("query_telemetry").select("id", { count: "exact", head: true })
        .eq("severity", "error").gte("created_at", desde),
      supabase.from("query_telemetry").select("id", { count: "exact", head: true })
        .eq("is_rls_violation", true).gte("created_at", desde),
      supabase.from("query_telemetry").select("created_at")
        .order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    const falha = erros.error ?? rls.error ?? ultima.error;
    if (falha) throw new Error(`telemetry_query_failed: ${falha.message}`);

    const blocos = avaliarBlocos({
      erros: erros.count ?? 0,
      violacoesRls: rls.count ?? 0,
      ultimaTelemetriaEm: ultima.data?.created_at ?? null,
      agora,
    });
    for (const b of blocos) {
      if (b.type === "RLS_VIOLATION") log.error("rls_violations_detected", { count: b.count });
      else log.warn("block_detected", { type: b.type, count: b.count });
    }

    const { data: run, error: runError } = await supabase
      .from("qa_block_monitor_runs")
      .insert({ trigger, triggered_by: acionadoPor, blocks: blocos, blocks_count: blocos.length })
      .select("id, ran_at")
      .single();
    if (runError) throw new Error(`run_insert_failed: ${runError.message}`);

    const limpeza = await supabase.from("qa_block_monitor_runs").delete()
      .lt("ran_at", new Date(agora - RETENCAO_HISTORICO_DIAS * 86_400_000).toISOString());
    if (limpeza.error) log.warn("history_prune_failed", { err: limpeza.error.message });

    // Aviso so no cron: o clique em "Verificar agora" ja mostra o resultado na tela.
    let notificados = 0;
    if (trigger === "cron" && blocos.length > 0) {
      const { data: recentes, error: recentesError } = await supabase
        .from("workspace_notifications")
        .select("metadata")
        .contains("metadata", { source: FONTE_AVISO })
        .gte("created_at", new Date(agora - DEDUPE_ALERTA_MS).toISOString());
      if (recentesError) throw new Error(`dedupe_query_failed: ${recentesError.message}`);
      const jaAvisados = new Set(
        (recentes ?? []).map((r) => String((r.metadata as Record<string, unknown> | null)?.block_type ?? "")),
      );

      const avisar = blocosParaNotificar(blocos, jaAvisados);
      if (avisar.length > 0) {
        const { data: devs, error: devsError } = await supabase
          .from("user_roles").select("user_id").eq("role", "dev");
        if (devsError) throw new Error(`devs_query_failed: ${devsError.message}`);

        const linhas = (devs ?? []).flatMap((dev) =>
          avisar.map((b) => ({
            user_id: dev.user_id,
            ...montarAviso(b),
            action_url: "/admin/telemetria",
            metadata: { source: FONTE_AVISO, block_type: b.type, count: b.count ?? null, run_id: run.id },
          }))
        );
        if (linhas.length > 0) {
          const { error: avisoError } = await supabase.from("workspace_notifications").insert(linhas);
          if (avisoError) throw new Error(`notification_insert_failed: ${avisoError.message}`);
          notificados = linhas.length;
        }
      }
    }

    log.info("monitor_ok", { blocks_count: blocos.length, trigger, notificados });
    return log.respond(new Response(
      JSON.stringify({ run_id: run.id, ran_at: run.ran_at, trigger, blocks: blocos, notified: notificados }),
      { headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } },
    ));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    log.error("monitor_failed", { err: message });
    return log.respond(new Response(JSON.stringify({ error: "monitor_failed" }), {
      status: 500,
      headers: { ...cors, "Content-Type": "application/json" },
    }));
  }
});
