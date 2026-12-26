import { createClient } from "npm:@supabase/supabase-js@2.42.7"
import { createStructuredLogger } from "../_shared/structured-logger.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";
import { authorize } from "../_shared/authorize.ts";
import { getCorsHeaders } from "../_shared/cors.ts";

const errorMessage = (error: unknown) => error instanceof Error ? error.message : "erro_desconhecido";

/**
 * Checa um bridge pelo contrato real: `?op=ping` devolve `{ ok: true }`.
 * Um HTTP 200 não basta — o corpo precisa confirmar `ok`, senão um gateway
 * respondendo 200 com HTML contaria como saudável.
 */
async function checkBridge(
  key: 'bridge_external' | 'bridge_crm',
  url: string,
  logEvent: string,
  health: { services: Record<string, { status: string; latency?: number; error?: string }> },
  anonKey: string,
) {
  const start = Date.now();
  try {
    const res = await fetch(url, {
      headers: anonKey ? { apikey: anonKey, Authorization: `Bearer ${anonKey}` } : {},
      signal: AbortSignal.timeout(3000),
    });
    const body = await res.json().catch(() => null) as { ok?: boolean; status?: string } | null;
    const ok = res.ok && body?.ok === true;
    health.services[key].status = ok ? 'healthy' : 'unhealthy';
    health.services[key].latency = Date.now() - start;
    if (!ok) {
      health.services[key].error = `http_${res.status}${body?.ok === true ? '' : '_sem_ok'}`;
    }
  } catch (e) {
    health.services[key].status = 'unhealthy';
    health.services[key].latency = Date.now() - start;
    health.services[key].error = errorMessage(e);
  }
  if (health.services[key].status !== 'healthy') {
    createStructuredLogger({ fn: 'system-healthcheck', requestId: 'bridge-check' }).warn(logEvent, {
      err: health.services[key].error,
      latency: health.services[key].latency,
    });
  }
}

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }
  // O SDK Supabase invoca Edge Functions por POST; GET mantém o endpoint útil
  // para diagnósticos autenticados fora do navegador.
  if (req.method !== 'GET' && req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'metodo_nao_permitido' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const access = await authorize(req, { requireRole: 'dev', enforceServerSide: true });
  if (!access.ok) return access.response;

  const requestId = getOrCreateRequestId(req);
  const log = createStructuredLogger({ fn: "system-healthcheck", requestId, req });

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    log.info('health_check_start');

    const health: any = {
      timestamp: new Date().toISOString(),
      request_id: requestId,
      services: {
        database: { status: 'unknown' },
        auth: { status: 'unknown' },
        bridge_external: { status: 'unknown' },
        bridge_crm: { status: 'unknown' }
      }
    }

    // 1. Check Database
    const startDb = Date.now();
    const { data: dbData, error: dbError } = await supabaseClient
      .from('profiles')
      .select('count', { count: 'exact', head: true })
      .limit(1)

    health.services.database.status = dbError ? 'unhealthy' : 'healthy'
    health.services.database.latency = Date.now() - startDb;
    
    if (dbError) {
      health.services.database.error = dbError.message;
      log.error('database_check_failed', { err: dbError.message, latency: health.services.database.latency });
    }

    // 2. Check Auth
    // Chamada real ao GoTrue: um 'healthy' fixo escondia o Auth fora do ar e o
    // status geral continuava verde, porque auth esta na lista de criticos.
    const startAuth = Date.now();
    try {
      const authRes = await fetch(`${Deno.env.get('SUPABASE_URL') ?? ''}/auth/v1/health`, {
        headers: { apikey: Deno.env.get('SUPABASE_ANON_KEY') ?? '' },
        signal: AbortSignal.timeout(3000),
      });
      health.services.auth.status = authRes.ok ? 'healthy' : 'unhealthy';
      health.services.auth.latency = Date.now() - startAuth;
      if (!authRes.ok) {
        health.services.auth.error = `http_${authRes.status}`;
        log.warn('auth_check_failed', { status: authRes.status, latency: health.services.auth.latency });
      }
    } catch (e) {
      const message = errorMessage(e);
      health.services.auth.status = 'unhealthy';
      health.services.auth.latency = Date.now() - startAuth;
      health.services.auth.error = message;
      log.warn('auth_check_failed', { err: message });
    }

    // 3. Check External DB Bridge
    // O bridge expõe saúde pública em `?op=ping`. Antes era `VITE_EXTERNAL_DB_URL/health`:
    // a variável não existe em nenhum outro ponto do projeto e o path `/health` não é
    // servido pelo bridge, então a checagem caía em `skipped` e o painel ficava verde.
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const bridgeUrl = supabaseUrl ? `${supabaseUrl}/functions/v1/external-db-bridge` : '';
    if (bridgeUrl) {
      await checkBridge('bridge_external', `${bridgeUrl}?op=ping`, 'external_bridge_check_failed', health, Deno.env.get('SUPABASE_ANON_KEY') ?? '');
    } else {
      health.services.bridge_external.status = 'skipped'
    }

    // 4. Check CRM Bridge
    const crmUrl = supabaseUrl ? `${supabaseUrl}/functions/v1/crm-db-bridge` : '';
    if (crmUrl) {
      await checkBridge('bridge_crm', `${crmUrl}?op=ping`, 'crm_bridge_check_failed', health, Deno.env.get('SUPABASE_ANON_KEY') ?? '');
    } else {
      health.services.bridge_crm.status = 'skipped'
    }

    // Overall status
    const criticalServices = ['database', 'auth'];
    const allCriticalHealthy = criticalServices.every((key) => health.services[key].status === 'healthy');
    const allHealthy = Object.values(health.services).every((s: any) => s.status === 'healthy' || s.status === 'skipped');
    
    health.status = allHealthy ? 'healthy' : (allCriticalHealthy ? 'degraded' : 'down');

    log.info('health_check_complete', { status: health.status });

    return log.respond(new Response(JSON.stringify(health), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200
    }));

  } catch (error) {
    const message = errorMessage(error);
    log.error('health_check_critical_error', { err: message });
    return log.respond(new Response(JSON.stringify({ error: message, request_id: requestId }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500
    }));
  }
})
