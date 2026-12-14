import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import { getCorsHeaders } from "../_shared/cors.ts";
import { withStructuredLogging } from "../_shared/structured-logger.ts";
import { z } from "https://deno.land/x/zod@v3.23.8/mod.ts";

/**
 * DOC-05 (fatia final): coleta o IP real do navegador ANTES do
 * signInWithPassword e grava o veredito em pre_login_ip_checks, com o email
 * (ainda sem sessão/JWT — login nem começou). O `password_verification_hook`
 * (Postgres, configurado no Dashboard) consulta esse veredito pelo user_id
 * resolvido e rejeita a emissão do token quando não autorizado — sem isso o
 * hook nativo do GoTrue não tem acesso ao IP do chamador (confirmado na doc
 * oficial: o evento do hook só traz user_id/claims/valid).
 *
 * Pública e sem JWT (não existe sessão ainda). Fail-open na resposta ao
 * cliente — quem decide de verdade é o hook no servidor; esta edge só
 * alimenta o veredito e dá feedback de UX imediato.
 */
const BodySchema = z.object({
  email: z.string().email().max(320),
}).passthrough();

interface GeoInfo {
  city: string;
  region: string;
  country: string;
}

async function getGeoInfo(ip: string): Promise<GeoInfo | null> {
  try {
    const response = await fetch(`https://ipwho.is/${ip}?fields=success,city,region,country_code`);
    const data = await response.json();
    if (data.success === true) {
      return { city: data.city || "Desconhecida", region: data.region || "", country: data.country_code || "" };
    }
    return null;
  } catch (e) {
    console.error("Erro ao buscar geolocalização:", e);
    return null;
  }
}

Deno.serve(withStructuredLogging("pre-login-ip-check", async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };

  try {
    const rawBody = await req.json().catch(() => ({}));
    const parsed = BodySchema.safeParse(rawBody);
    if (!parsed.success) {
      // Fail-open: o hook do servidor é quem bloqueia de verdade.
      return new Response(JSON.stringify({ allowed: true, reason: "email_invalido" }), { headers: jsonHeaders });
    }
    const emailNormalizado = parsed.data.email.trim().toLowerCase();
    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // PLC-38: edge publica, chamada antes de existir sessao. Sem teto por IP ela
    // vira sondagem livre de e-mails e consumo da consulta externa de geolocalizacao.
    // Fail-open quando o proprio limitador esta fora: quem barra o login e o hook.
    const { data: budget } = await admin.rpc("check_rate_limit", {
      _identifier: `ip:${clientIp}`,
      _endpoint: "pre-login-ip-check",
      _max_requests: 20,
      _window_seconds: 60,
      _block_duration_seconds: 300,
    });
    if ((budget as { allowed?: boolean } | null)?.allowed === false) {
      return new Response(JSON.stringify({ error: "rate_limit_excedido" }), {
        status: 429,
        headers: { ...jsonHeaders, "Retry-After": "300" },
      });
    }

    const { data: settings } = await admin
      .from("access_security_settings")
      .select("*")
      .limit(1)
      .single();

    if (!settings || !(settings.ip_whitelist_enabled || settings.city_whitelist_enabled)) {
      // Sem restrição ativa: o hook também vai liberar direto, nem precisa do registro.
      return new Response(JSON.stringify({ allowed: true, reason: "sem_restricao" }), { headers: jsonHeaders });
    }

    const geo = settings.city_whitelist_enabled ? await getGeoInfo(clientIp) : null;

    const { data: decisao, error: decisaoError } = await admin.rpc("verificar_acesso_por_ip", {
      _ip: clientIp,
      _cidade: geo?.city ?? null,
      _uf: geo?.region ?? null,
      _pais: geo?.country ?? null,
      _geo_indisponivel: settings.city_whitelist_enabled && geo === null,
    });

    if (decisaoError) {
      console.error("Erro ao verificar acesso por IP:", decisaoError.message);
      // Fail-open na resposta: o hook, do lado do servidor, fecha o acesso
      // quando não há veredito — então não registrar aqui é seguro.
      return new Response(JSON.stringify({ allowed: true, reason: "verificacao_indisponivel" }), { headers: jsonHeaders });
    }

    const veredito = (decisao ?? {}) as { allowed?: boolean; reason?: string };
    const allowed = veredito.allowed !== false;

    await admin.from("pre_login_ip_checks").insert({
      email_normalizado: emailNormalizado,
      ip: clientIp,
      allowed,
      reason: veredito.reason || "ok",
    });

    return new Response(JSON.stringify({ allowed, reason: veredito.reason || "ok" }), { headers: jsonHeaders });
  } catch (error) {
    console.error("Erro no pre-login-ip-check:", error);
    return new Response(JSON.stringify({ allowed: true, reason: "erro_interno" }), { headers: jsonHeaders });
  }
}));
