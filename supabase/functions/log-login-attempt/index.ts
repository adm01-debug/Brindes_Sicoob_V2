import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.49.4";
import { getCorsHeaders, handleCorsPreflightIfNeeded } from "../_shared/cors.ts";
import { RateLimiter, applyRateLimit } from "../_shared/rate-limiter.ts";
import { z } from "npm:zod@3.23.8";
import { createStructuredLogger } from "../_shared/structured-logger.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";
import { rateLimitClientIp } from "../rate-limit-check/contract.ts";
import {
  LOGIN_LOCKOUT,
  UNVERIFIED_SUCCESS_REASON,
  decideLockout,
  normalizeAttemptEmail,
  resolveAttemptSuccess,
} from "./contract.ts";

// `ip_address` e `success` NÃO vêm do corpo: o IP sai dos cabeçalhos da borda e
// o sucesso é provado com o JWT do chamador (EXT-AUD10-07).
const LoginAttemptSchema = z.object({
  mode: z.enum(["log", "check"]).default("log"),
  email: z.string().email().max(255),
  user_id: z.string().uuid().nullish(),
  success: z.boolean().default(false),
  failure_reason: z.string().max(500).nullish(),
  user_agent: z.string().max(512).nullish(),
});

// Rate limiter: check + log por tentativa consomem duas chamadas; 30/min por IP
// (antes 10/min) sem abrir espaço para abuso do histórico.
const loginLogLimiter = new RateLimiter({
  maxRequests: 30,
  windowMs: 60 * 1000,
  keyPrefix: 'login-log',
});

function jsonResponse(log: ReturnType<typeof createStructuredLogger>, corsHeaders: Record<string, string>, body: unknown, status = 200) {
  return log.respond(new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  }));
}

/** Sessão do portador do JWT (null = chamada anônima). */
async function sessionEmailOf(
  admin: SupabaseClient,
  req: Request,
): Promise<string | null> {
  const header = req.headers.get("Authorization") ?? "";
  const token = header.replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error) return null;
  return data.user?.email ?? null;
}

Deno.serve(async (req) => {
  const requestId = getOrCreateRequestId(req);
  const log = createStructuredLogger({ fn: "log-login-attempt", requestId, req });
  
  const corsHeaders = getCorsHeaders(req);
  const preflightResponse = handleCorsPreflightIfNeeded(req);
  if (preflightResponse) return preflightResponse;

  log.info("request_start");

  try {
    const rateLimitResponse = await applyRateLimit(req, loginLogLimiter);
    if (rateLimitResponse) {
      log.warn("rate_limit_exceeded");
      const headers = new Headers(rateLimitResponse.headers);
      Object.entries(corsHeaders).forEach(([k, v]) => headers.set(k, v));
      return log.respond(new Response(rateLimitResponse.body, {
        status: rateLimitResponse.status,
        headers,
      }));
    }

    const body = await req.json().catch(() => null);
    const parsed = LoginAttemptSchema.safeParse(body);
    if (!parsed.success) {
      log.warn("validation_failed", { errors: parsed.error.flatten().fieldErrors });
      return jsonResponse(log, corsHeaders, { error: parsed.error.flatten().fieldErrors }, 400);
    }
    const { mode, email, user_id, success, failure_reason, user_agent } = parsed.data;
    const normalizedEmail = normalizeAttemptEmail(email);

    // Use service_role to bypass RLS
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    if (mode === "check") {
      const since = new Date(Date.now() - LOGIN_LOCKOUT.windowSeconds * 1000).toISOString();
      const { data, error } = await supabaseAdmin
        .from("login_attempts")
        .select("created_at")
        .eq("email", normalizedEmail)
        .eq("success", false)
        .gte("created_at", since)
        .order("created_at", { ascending: true })
        .limit(LOGIN_LOCKOUT.maxFailures);

      if (error) {
        // Fail-open: sem o histórico o login não pode ser barrado para todos.
        log.error("lockout_query_failed", { err: error });
        return jsonResponse(log, corsHeaders, {
          locked: false,
          failedAttempts: 0,
          remainingSeconds: 0,
          unavailable: true,
        });
      }

      const decision = decideLockout(
        (data ?? []).map((row: { created_at: string }) => Date.parse(row.created_at)),
        Date.now(),
      );
      log.info("lockout_checked", {
        locked: decision.locked,
        failed_attempts: decision.failedAttempts,
        email_domain: normalizedEmail.split("@")[1],
      });
      return jsonResponse(log, corsHeaders, decision);
    }

    const outcome = resolveAttemptSuccess(success, await sessionEmailOf(supabaseAdmin, req), normalizedEmail);
    if (!outcome.verified) {
      log.warn("unverified_success_rejected", { email_domain: normalizedEmail.split("@")[1] });
      return jsonResponse(log, corsHeaders, { error: UNVERIFIED_SUCCESS_REASON }, 401);
    }

    const { error } = await supabaseAdmin.from("login_attempts").insert({
      email: normalizedEmail,
      user_id: user_id || null,
      ip_address: rateLimitClientIp(req.headers),
      success: outcome.success,
      failure_reason: outcome.failureReason ?? failure_reason ?? null,
      user_agent: user_agent || req.headers.get("user-agent") || null,
    });

    if (error) {
      log.error("db_insert_failed", { err: error });
      return jsonResponse(log, corsHeaders, { error: "Failed to log attempt" }, 500);
    }

    log.info("login_attempt_logged", { success: outcome.success, email_domain: normalizedEmail.split('@')[1] });
    return jsonResponse(log, corsHeaders, { ok: true });
  } catch (err) {
    log.error("request_uncaught_error", { err });
    return jsonResponse(log, corsHeaders, { error: "Internal error" }, 500);
  }
});
