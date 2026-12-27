import { createClient } from "npm:@supabase/supabase-js@2.42.7"
import { createStructuredLogger } from "../_shared/structured-logger.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";
import { authorize } from "../_shared/authorize.ts";
import { requireInternalService } from "../_shared/internal-service-auth.ts";
import { guardPublicEndpoint, publicEndpointBudgets } from "../_shared/public-endpoint-guard.ts";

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
  const auth = recusa === null
    ? { ok: true as const, user: { id: "cron" }, role: null }
    : await authorize(req, { requireRole: "supervisor", enforceServerSide: true });
  if (!auth.ok) return log.respond(auth.response);

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const now = new Date();
    const fiveMinutesAgo = new Date(now.getTime() - 5 * 60 * 1000).toISOString();

    const { count: errorCount, error: telError } = await supabaseClient
      .from('telemetry_query_performance')
      .select('*', { count: 'exact', head: true })
      .eq('severity', 'error')
      .gte('created_at', fiveMinutesAgo);

    if (telError) {
      log.error("telemetry_query_failed", { err: telError.message });
      throw telError;
    }

    const currentCount = errorCount || 0;
    const threshold = 10; 

    if (currentCount >= threshold) {
      log.warn("threshold_exceeded", { count: currentCount, threshold });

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
              message: `Detectamos ${currentCount} erros nos últimos 5 minutos. Verifique o dashboard de telemetria imediatamente.`,
              type: 'system',
              metadata: { errorCount: currentCount, period: '5m' }
            });
          if (insertError) {
            log.error("alert_insert_failed", { err: insertError.message });
          } else {
            sent += 1;
          }
        }
        log.info("alerts_sent", { admin_count: admins.length, delivered: sent });
      }
      
      return log.respond(new Response(JSON.stringify({ status: 'alert_sent', errorCount: currentCount }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }));
    }

    log.info("monitor_ok", { errorCount: currentCount });

    return log.respond(new Response(JSON.stringify({ status: 'ok', errorCount: currentCount }), {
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
