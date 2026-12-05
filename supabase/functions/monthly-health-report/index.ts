import { createClient } from "npm:@supabase/supabase-js@2.42.7"
import { createStructuredLogger } from "../_shared/structured-logger.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";
import { requireInternalService } from "../_shared/internal-service-auth.ts";
import { guardPublicEndpoint, publicEndpointBudgets } from "../_shared/public-endpoint-guard.ts";

const errorMessage = (error: unknown) => error instanceof Error ? error.message : "erro_desconhecido";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-request-id',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {

  // PLC-38: endpoint publico com teto por IP (check_rate_limit).
  const limitado = await guardPublicEndpoint(req, "monthly-health-report", publicEndpointBudgets.generic);
  if (limitado) return limitado;
    return new Response(null, { headers: corsHeaders })
  }
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'metodo_nao_permitido' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const denied = await requireInternalService(req)
  if (denied) return denied

  const requestId = getOrCreateRequestId(req);
  const log = createStructuredLogger({ fn: "monthly-health-report", requestId, req });
  log.info("report_generation_start");

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

    const { data: errorStats } = await supabaseClient
      .from('telemetry_query_performance')
      .select('severity')
      .gte('created_at', firstDay);

    const errorCount = errorStats?.filter(s => s.severity === 'error').length || 0;
    const slowCount = errorStats?.filter(s => s.severity === 'slow' || s.severity === 'very_slow').length || 0;

    const { data: slaStats } = await supabaseClient
      .from('sicoob_orders')
      .select('sla_status')
      .gte('created_at', firstDay);

    const slaCompliance = slaStats?.length 
      ? (slaStats.filter(s => s.sla_status === 'met').length / slaStats.length) * 100 
      : 100;

    const report = {
      month: now.getMonth() + 1,
      year: now.getFullYear(),
      telemetry: {
        total_errors: errorCount,
        total_slow_queries: slowCount,
      },
      business: {
        sla_compliance: `${slaCompliance.toFixed(1)}%`,
        total_orders: slaStats?.length || 0
      },
      status: errorCount > 50 ? 'Critical' : errorCount > 10 ? 'Degraded' : 'Healthy'
    };

    log.info("report_generated", { status: report.status, orders: slaStats?.length });

    return log.respond(new Response(JSON.stringify(report), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    }));

  } catch (error) {
    const message = errorMessage(error);
    log.error("report_generation_failed", { err: message });
    return log.respond(new Response(JSON.stringify({ error: message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500
    }));
  }
})
