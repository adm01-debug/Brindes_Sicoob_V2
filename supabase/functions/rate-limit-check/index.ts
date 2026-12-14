import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import { getCorsHeaders } from '../_shared/cors.ts';
import { z } from "https://deno.land/x/zod@v3.23.8/mod.ts";
import { RATE_LIMIT_ENDPOINTS, interpretRpcResult, rateLimitClientIp, rpcArgs } from './contract.ts';
import { createStructuredLogger } from '../_shared/structured-logger.ts';
import { getOrCreateRequestId } from '../_shared/request-id.ts';

const BodySchema = z.object({
  endpoint: z.enum(RATE_LIMIT_ENDPOINTS).default('api'),
}).partial();

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  const log = createStructuredLogger({ fn: 'rate-limit-check', requestId: getOrCreateRequestId(req), req });
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    let rawBody: unknown = {};
    try {
      rawBody = await req.json();
    } catch {
      // Empty body is fine — defaults apply
    }

    const parsed = BodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return new Response(
        JSON.stringify({ error: "Validation failed", details: parsed.error.flatten().fieldErrors }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const endpoint = parsed.data.endpoint || 'api';
    const clientIP = rateLimitClientIp(req.headers);

    // Contagem durável: RPC check_rate_limit (service_role), a mesma de runBotProtection.
    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );
    const { data, error } = await admin.rpc('check_rate_limit', rpcArgs(endpoint, clientIP));
    if (error) {
      // Fail-open: falha do banco nunca pode travar login/aprovação.
      log.error('rate_limit_rpc_failed', { err: error.message });
      return new Response(
        JSON.stringify({ allowed: true, error: 'rate_limit_indisponivel' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const decision = interpretRpcResult(data, endpoint, Date.now());
    const rateHeaders = {
      'X-RateLimit-Limit': decision.limit.toString(),
      'X-RateLimit-Remaining': decision.remaining.toString(),
      'X-RateLimit-Reset': decision.resetAtMs.toString(),
    };

    if (!decision.allowed) {
      log.warn('rate_limit_exceeded', { endpoint, remaining: 0 });

      return new Response(
        JSON.stringify({
          allowed: false,
          error: 'Rate limit exceeded',
          remaining: 0,
          retryAfter: decision.retryAfter,
          resetAt: new Date(decision.resetAtMs).toISOString(),
        }),
        {
          status: 429,
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json',
            ...rateHeaders,
            'Retry-After': decision.retryAfter.toString(),
          },
        }
      );
    }

    return new Response(
      JSON.stringify({
        allowed: true,
        remaining: decision.remaining,
        resetAt: new Date(decision.resetAtMs).toISOString(),
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
          ...rateHeaders,
        },
      }
    );
  } catch (error: any) {
    log.error('rate_limit_check_failed', { err: error });
    return new Response(
      JSON.stringify({ allowed: true, error: error.message }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
