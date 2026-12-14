import { getCorsHeaders, handleCorsPreflightIfNeeded } from '../_shared/cors.ts';
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { z } from "https://deno.land/x/zod@v3.23.8/mod.ts";
import { createStructuredLogger, type StructuredLogger } from "../_shared/structured-logger.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";

const AccessBodySchema = z.object({
  // `ip` nao entra no schema de proposito: o IP do chamador vem sempre do
  // cabecalho do proxy. Aceitar `body.ip` deixava o cliente declarar o proprio
  // IP e furar a whitelist (DOC-05).
  userAgent: z.string().max(512).optional(),
}).passthrough();
// CORS headers are now dynamic — use getCorsHeaders(req) inside the handler
// See _shared/cors.ts for the centralized configuration

interface GeoInfo {
  ip: string;
  city: string;
  region: string;
  country: string;
  org: string;
}

async function getGeoInfo(ip: string, log: StructuredLogger): Promise<GeoInfo | null> {
  try {
    // ipwho.is: HTTPS e gratuito para qualquer uso. O ip-api.com era HTTP e
    // só aceitava uso não-comercial (`validate-access/index.ts:22-23`).
    const response = await fetch(`https://ipwho.is/${ip}?fields=success,city,region,country_code,connection,ip`);
    const data = await response.json();

    if (data.success === true) {
      return {
        ip: data.ip || ip,
        city: data.city || "Desconhecida",
        region: data.region || "",
        country: data.country_code || "",
        org: data.connection?.isp || data.connection?.org || "",
      };
    }
    return null;
  } catch (e) {
    log.warn("geo_lookup_failed", { err: e });
    return null;
  }
}

Deno.serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  const log = createStructuredLogger({ fn: "validate-access", requestId: getOrCreateRequestId(req), req });
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Autenticar o usuário
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const supabaseUser = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: { user }, error: userError } = await supabaseUser.auth.getUser();
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: "Token inválido" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const userId = user.id;
    const userEmail = user.email || "";

    // Obter e validar body da request
    const rawBody = await req.json().catch(() => ({}));
    const parsedBody = AccessBodySchema.safeParse(rawBody);
    const body = parsedBody.success ? parsedBody.data : {};
    // IP confiavel: so o cabecalho do proxy. O cliente nao declara mais o IP.
    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const userAgent = body.userAgent || req.headers.get("user-agent") || "";

    // Buscar configurações de segurança
    const { data: settings } = await supabaseAdmin
      .from("access_security_settings")
      .select("*")
      .limit(1)
      .single();

    if (!settings) {
      // Sem configurações = acesso livre
      return new Response(
        JSON.stringify({ allowed: true, reason: "no_settings" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const results: { allowed: boolean; reason: string; details?: Record<string, unknown> } = {
      allowed: true,
      reason: "ok",
    };

    // ============ VERIFICACAO DE IP E CIDADE (regra no servidor) ============
    // A decisao mora em public.verificar_acesso_por_ip; a edge so coleta os
    // dados e registra o bloqueio. Quando a regra esta ativa, a falha de
    // geolocalizacao bloqueia (fail-closed) em vez de liberar.
    if (settings.ip_whitelist_enabled || settings.city_whitelist_enabled) {
      const geo = settings.city_whitelist_enabled ? await getGeoInfo(clientIp, log) : null;

      const { data: decisao, error: decisaoError } = await supabaseAdmin.rpc(
        "verificar_acesso_por_ip",
        {
          _ip: clientIp,
          _cidade: geo?.city ?? null,
          _uf: geo?.region ?? null,
          _pais: geo?.country ?? null,
          _geo_indisponivel: settings.city_whitelist_enabled && geo === null,
        },
      );

      if (decisaoError) {
        log.error("ip_access_check_failed", { err: decisaoError.message });
        results.allowed = false;
        results.reason = "verificacao_indisponivel";
        results.details = { error: decisaoError.message };
      } else {
        const veredito = (decisao ?? {}) as { allowed?: boolean; reason?: string };
        if (veredito.allowed === false) {
          results.allowed = false;
          results.reason = veredito.reason || "acesso_bloqueado";
          results.details = {
            detected_ip: clientIp,
            detected_city: geo?.city ?? null,
            detected_state: geo?.region ?? null,
            detected_country: geo?.country ?? null,
          };

          await supabaseAdmin.from("access_blocked_log").insert({
            user_id: userId,
            email: userEmail,
            ip_address: clientIp,
            city: geo?.city ?? null,
            state: geo?.region ?? null,
            country: geo?.country ?? null,
            block_reason: results.reason,
            user_agent: userAgent,
          });
        }
      }
    }

    // ============ VERIFICAÇÃO DE TENTATIVAS FALHADAS ============
    if (settings.max_failed_attempts > 0) {
      const lockoutTime = new Date(Date.now() - settings.lockout_duration_minutes * 60 * 1000).toISOString();

      const { count } = await supabaseAdmin
        .from("login_attempts")
        .select("*", { count: "exact", head: true })
        .eq("ip_address", clientIp)
        .eq("success", false)
        .gte("created_at", lockoutTime);

      if ((count || 0) >= settings.max_failed_attempts) {
        results.allowed = false;
        results.reason = "too_many_attempts";
        results.details = {
          attempts: count,
          lockout_minutes: settings.lockout_duration_minutes,
        };
      }
    }

    log.info("access_check", { allowed: results.allowed, reason: results.reason });

    return new Response(
      JSON.stringify(results),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    log.error("access_validation_failed", { err: error });
    return new Response(
      JSON.stringify({ error: "Erro interno", allowed: false, reason: "erro_interno" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
