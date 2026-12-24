/**
 * Cliente de leitura do catálogo externo (`doufsxqlfjyuvxuezpln`).
 *
 * O portal local NÃO tem tabela `products` — ela vive no sistema de origem.
 * Credencial resolvida DB-first (`integration_credentials`), com fallback para
 * env, igual ao `external-db-bridge`.
 */
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { authenticateUser } from "./auth.ts";
import { getCorsHeaders } from "./cors.ts";
import { resolveCredential } from "./credentials.ts";
import { applyRateLimit, rateLimiters } from "./rate-limiter.ts";
import { castSupabaseClient, type ServiceClient } from "./supabase-client-adapter.ts";
import { createReadOnlyCatalogFetch } from "./external-read-only.ts";

let cached: ServiceClient | null = null;

export function resetCatalogClientCache() {
  cached = null;
}

export async function getReadOnlyCatalogClient(): Promise<ServiceClient | null> {
  if (cached) return cached;
  const [{ value: url }, { value: key }] = await Promise.all([
    resolveCredential("EXTERNAL_PROMOBRIND_URL"),
    resolveCredential("EXTERNAL_PROMOBRIND_SERVICE_ROLE_KEY"),
  ]);
  if (!url || !key) return null;
  cached = castSupabaseClient(
    createClient(url, key, {
      db: { schema: "public" },
      global: {
        fetch: createReadOnlyCatalogFetch(),
        headers: { "x-connection-timeout": "15000" },
      },
    }),
  );
  return cached;
}

/** `sale_price` é o campo canônico de venda; `price` fica como legado. */
export function precoDoCatalogo(p: { sale_price?: number | null; price?: number | null }): number | null {
  const valor = Number(p.sale_price ?? p.price ?? 0);
  return Number.isFinite(valor) && valor > 0 ? valor : null;
}

// ---------------------------------------------------------------------------
// Contrato legado, ainda consumido por 6 edge functions
// ---------------------------------------------------------------------------
// `categories-api`, `commemorative-dates`, `expert-chat`, `external-db-inspect`,
// `materials-api` e `quote-price-attestation/handler.ts` importam
// `createExternalCatalogClient`, `prepareAuthenticatedCatalogRequest` e
// `catalogFunctionErrorResponse`. Remover estes três sem migrar os seis
// consumidores derrubava o `deno check` com 16 erros (TS2305 nos imports e
// TS7006 em cascata, porque o cliente virava `any`). O cliente novo
// (`getReadOnlyCatalogClient`) é o caminho preferido para código novo; estes
// ficam como ponte até os consumidores migrarem, um por PR.

type CatalogRequestContext =
  | { ok: true; corsHeaders: Record<string, string>; userId: string; response: null }
  | { ok: false; corsHeaders: Record<string, string>; userId: null; response: Response };

/** Aplica CORS e autenticação comum às APIs privadas do catálogo. */
export async function prepareAuthenticatedCatalogRequest(req: Request): Promise<CatalogRequestContext> {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return {
      ok: false,
      corsHeaders,
      userId: null,
      response: new Response(null, { headers: corsHeaders }),
    };
  }

  const authentication = await authenticateUser(req);
  if (!authentication.ok) {
    return {
      ok: false,
      corsHeaders,
      userId: null,
      response: new Response(JSON.stringify({ error: authentication.error }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }),
    };
  }

  // PLA-T095: teto por usuário autenticado. O catálogo é banco de terceiro e
  // estas APIs o consultam com service_role nosso — sem limite, um usuário
  // martelava a origem em nome do portal. Vai aqui, e não em cada função, para
  // que toda API do catálogo (hoje três) herde o teto.
  const limitado = await applyRateLimit(
    req,
    rateLimiters.catalogo,
    () => authentication.userId,
    corsHeaders,
  );
  if (limitado) {
    return { ok: false, corsHeaders, userId: null, response: limitado };
  }

  return { ok: true, corsHeaders, userId: authentication.userId, response: null };
}

/**
 * Cria o cliente canônico de consulta ao catálogo externo.
 * As credenciais seguem a SSOT DB-first e o transporte bloqueia qualquer escrita.
 */
export async function createExternalCatalogClient() {
  const [{ value: url }, { value: serviceRoleKey }] = await Promise.all([
    resolveCredential("EXTERNAL_PROMOBRIND_URL"),
    resolveCredential("EXTERNAL_PROMOBRIND_SERVICE_ROLE_KEY"),
  ]);

  if (!url || !serviceRoleKey) return null;

  return createClient(url, serviceRoleKey, {
    global: { fetch: createReadOnlyCatalogFetch() },
  });
}

export function catalogFunctionErrorResponse(
  error: unknown,
  corsHeaders: Record<string, string>,
  context: string,
): Response {
  const message = error instanceof Error ? error.message : 'Erro desconhecido';
  console.error(`[${context}]`, message);
  return new Response(JSON.stringify({ error: message }), {
    status: 500,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
