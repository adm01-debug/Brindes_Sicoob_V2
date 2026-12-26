import { createClient } from "npm:@supabase/supabase-js@2.42.7"
import { createStructuredLogger } from "../_shared/structured-logger.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";
import { authorize } from "../_shared/authorize.ts";
import { requireInternalService } from "../_shared/internal-service-auth.ts";
import { guardPublicEndpoint, publicEndpointBudgets } from "../_shared/public-endpoint-guard.ts";
import { avaliarVerificacao, linhaDoHistorico, type GatilhoMonitor } from "./verificacao.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-request-id, traceparent',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  const requestId = getOrCreateRequestId(req);
  const log = createStructuredLogger({ fn: "error-monitor", requestId, req });
  log.info("monitor_start");

  // PLC-38: endpoint publico (verify_jwt=false) com teto por IP (check_rate_limit).
  const limitado = await guardPublicEndpoint(req, "error-monitor", publicEndpointBudgets.generic);
  if (limitado) return log.respond(limitado);

  // QA-62: o cron entra por credencial interna; humanos seguem exigindo supervisor.
  const recusa = await requireInternalService(req);
  const ehCron = recusa === null;
  const auth = ehCron
    ? { ok: true as const, user: { id: "cron" }, role: null }
    : await authorize(req, { requireRole: "supervisor", enforceServerSide: true });
  if (!auth.ok) return log.respond(auth.response);
  const trigger: GatilhoMonitor = ehCron ? "cron" : "manual";
  const triggeredBy = ehCron ? null : auth.user.id;

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const now = new Date();

    // EDG-43: toda verificacao deixa rastro em `error_monitor_runs`. Sem isso, um
    // monitor vivo mas cego (telemetria parada) responde `ok` com zero erros e
    // ninguem tem como distinguir de "nenhum erro de verdade".
    const registrar = async (
      r: ReturnType<typeof avaliarVerificacao>,
      entregues: number,
    ) => {
      const { error: runError } = await supabaseClient
        .from('error_monitor_runs')
        .insert(linhaDoHistorico(r, entregues));
      if (runError) log.error("run_insert_failed", { err: runError.message });
    };

    const { count: errorCount, error: telError } = await supabaseClient
      .from('telemetry_query_performance')
      .select('*', { count: 'exact', head: true })
      .eq('severity', 'error')
      .gte('created_at', new Date(now.getTime() - 5 * 60 * 1000).toISOString());

    if (telError) {
      log.error("telemetry_query_failed", { err: telError.message });
      const falhou = avaliarVerificacao({
        trigger, triggeredBy, errorCount: null, falhaTelemetria: telError.message,
      });
      await registrar(falhou, 0);
      throw telError;
    }

    const veredito = avaliarVerificacao({ trigger, triggeredBy, errorCount });

    if (veredito.deveAlertar) {
      log.warn("threshold_exceeded", { count: veredito.errorCount, threshold: veredito.threshold });

      const { data: admins } = await supabaseClient
        .from('user_roles')
        .select('user_id')
        .eq('role', 'admin');

      if (admins) {
        let sent = 0;
        for (const admin of admins) {
          // A coluna do texto é `message` (não existe `content`): com o nome errado o
          // insert falhava em silêncio e nenhum admin recebia o alerta.
          const { error: insertError } = await supabaseClient
            .from('workspace_notifications')
            .insert({
              user_id: admin.user_id,
              title: '🚨 Alerta de Erro Crítico',
              message: `Detectamos ${veredito.errorCount} erros nos últimos ${veredito.windowMinutes} minutos. Verifique o dashboard de telemetria imediatamente.`,
              type: 'system',
              action_url: '/admin/telemetria',
              metadata: { errorCount: veredito.errorCount, period: '5m', source: 'error-monitor' }
            });
          if (insertError) {
            log.error("alert_insert_failed", { err: insertError.message });
          } else {
            sent += 1;
          }
        }
        log.info("alerts_sent", { admin_count: admins.length, delivered: sent });
        await registrar(veredito, sent);
      } else {
        await registrar(veredito, 0);
      }
      
      return log.respond(new Response(JSON.stringify({ status: 'alert_sent', errorCount: veredito.errorCount }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }));
    }

    log.info("monitor_ok", { errorCount: veredito.errorCount });
    await registrar(veredito, 0);

    return log.respond(new Response(JSON.stringify({ status: 'ok', errorCount: veredito.errorCount }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    }));

  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    log.error("monitor_failed", { err: message });
    return log.respond(new Response(JSON.stringify({ error: "monitor_failed" }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500
    }));
  }
})
