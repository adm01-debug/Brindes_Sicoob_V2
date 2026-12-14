// PLC-36: adotado o logger estruturado SSOT, que injeta `request_id` em cada log.
import { withStructuredLogging } from '../_shared/structured-logger.ts';
import { getCorsHeaders } from '../_shared/cors.ts';
import { runBotProtection } from '../_shared/bot-protection.ts';

Deno.serve(withStructuredLogging("get-visitor-info", async (req: Request): Promise<Response> => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const headers = { ...corsHeaders, 'Content-Type': 'application/json' };

  // PLC-38: cada chamada gasta uma consulta paga ao ip-api.com. Sem limite, a
  // rota aberta vira proxy de geolocalizacao de terceiros.
  const protection = await runBotProtection(req, {
    endpoint: 'get-visitor-info',
    maxRequests: 30,
    windowSeconds: 60,
    blockSeconds: 300,
    allowSearchBots: false,
  }, corsHeaders);
  if (!protection.allowed) return protection.blockResponse!;

  try {
    // Extract visitor IP from proxy headers
    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      null;

    let city: string | null = null;
    let countryCode: string | null = null;

    // Server-side geolocation lookup (no CORS/sandbox issues)
    if (ip && ip !== 'unknown') {
      try {
        const geoRes = await fetch(`https://ipwho.is/${ip}?fields=success,city,country_code`, {
          signal: AbortSignal.timeout(3000),
        });
        if (geoRes.ok) {
          const geo = await geoRes.json();
          if (geo.success === true) {
            city = geo.city || null;
            countryCode = geo.country_code || null;
          }
        }
      } catch {
        // Geo lookup failed, still return IP
      }
    }

    return new Response(
      JSON.stringify({ ip, city, country_code: countryCode }),
      { status: 200, headers }
    );
  } catch {
    return new Response(JSON.stringify({ error: 'erro_interno' }), { status: 500, headers });
  }
}));
