// supabase/functions/_shared/public-endpoint-guard.ts
//
// PLC-38: funcoes publicas (verify_jwt=false) expostas na internet precisam de
// um teto de requisicoes. O limiter em memoria de `rate-limiter.ts` nao vale
// entre isolates nem entre regioes, entao aqui o teto vem de `check_rate_limit`
// (SECURITY DEFINER, executavel so por service_role), que e o contador
// transacional usado por quote-approval e send-transactional-email.
//
// Fail-closed: se o contador nao responder, a requisicao e recusada. Para o
// que e acionado por cron e por outra Edge Function, o segredo interno ja barra
// o mundo externo antes de chegar aqui; um 503 momentaneo so pede retry.

import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.49.4";
import { getCorsHeaders } from "./cors.ts";

export interface PublicEndpointBudget {
  /** Teto de requisicoes por janela, por identificador. */
  maxRequests: number;
  windowSeconds: number;
  blockSeconds?: number;
}

let cachedClient: SupabaseClient | null = null;

function serviceClient(): SupabaseClient | null {
  if (cachedClient) return cachedClient;
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return null;
  cachedClient = createClient(url, key, { auth: { persistSession: false } });
  return cachedClient;
}

/** Identidade para o contador: IP do chamador quando houver, senao a funcao. */
export function callerIdentifier(req: Request, fallback: string): string {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || req.headers.get("x-real-ip")?.trim()
    || "";
  return ip ? `ip:${ip}` : `fn:${fallback}`;
}

/**
 * Devolve a resposta 429 quando o chamador estourou o teto e a resposta 503
 * quando o contador esta fora. `null` significa "pode seguir".
 */
export async function guardPublicEndpoint(
  req: Request,
  endpoint: string,
  budget: PublicEndpointBudget,
  identifier: string = callerIdentifier(req, endpoint),
): Promise<Response | null> {
  const headers = getCorsHeaders(req);
  const json = (body: unknown, status: number, extra: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...headers, "Content-Type": "application/json", "Cache-Control": "no-store", ...extra },
    });

  const client = serviceClient();
  if (!client) return json({ error: "servico_nao_configurado" }, 503);

  const { data, error } = await client.rpc("check_rate_limit", {
    _identifier: identifier,
    _endpoint: endpoint,
    _max_requests: budget.maxRequests,
    _window_seconds: budget.windowSeconds,
    _block_duration_seconds: budget.blockSeconds ?? budget.windowSeconds,
  });

  const veredito = data as { allowed?: unknown; retry_after_seconds?: unknown } | null;
  if (error || !veredito || typeof veredito.allowed !== "boolean") {
    return json({ error: "protecao_indisponivel", message: "Nao foi possivel conferir o limite de requisicoes." }, 503);
  }
  if (veredito.allowed) return null;

  const retryAfter = typeof veredito.retry_after_seconds === "number"
    ? Math.max(1, Math.ceil(veredito.retry_after_seconds))
    : budget.windowSeconds;
  return json(
    { error: "rate_limit_exceeded", message: "Muitas requisicoes. Tente novamente mais tarde.", retry_after_seconds: retryAfter },
    429,
    { "Retry-After": String(retryAfter), "X-RateLimit-Limit": String(budget.maxRequests) },
  );
}

/** Tetos padrao por familia de funcao publica. */
export const publicEndpointBudgets = {
  /** Entradas de webhook de terceiros: rajada legitima, mas nao ilimitada. */
  webhook: { maxRequests: 600, windowSeconds: 60, blockSeconds: 120 } satisfies PublicEndpointBudget,
  /** Endpoint sem dono conhecido: teto baixo. */
  generic: { maxRequests: 120, windowSeconds: 60, blockSeconds: 300 } satisfies PublicEndpointBudget,
  /** Sondagem operacional (health/ownership): pode bater seguido. */
  probe: { maxRequests: 300, windowSeconds: 60, blockSeconds: 60 } satisfies PublicEndpointBudget,
};