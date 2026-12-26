// supabase/functions/_shared/cors.ts
// Centralized CORS configuration — restrict to known origins

const EXACT_ALLOWED_ORIGINS = new Set([
  'https://vamos-build-awesome.lovable.app',
  'https://id-preview--fe8e4c8b-66f6-4a3b-bbec-0366e2d42e04.lovable.app',
  'https://fe8e4c8b-66f6-4a3b-bbec-0366e2d42e04.lovableproject.com',
  'https://promogifts.com.br',
  'https://www.promogifts.com.br',
  'https://brindes-sicoob-v2.vercel.app',
  'http://localhost:5173',
  'http://localhost:8080',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:8080',
  'http://127.0.0.1:3000',
]);

// Projeto Lovable de origem do portal. Os padrões abaixo eram genéricos
// (`[a-z0-9-]+`), o que aceitava CORS de qualquer aplicativo Lovable de
// terceiro; com o ID fixo só os previews deste projeto continuam aceitos (EDG-39).
const LOVABLE_PROJECT_ID = 'fe8e4c8b-66f6-4a3b-bbec-0366e2d42e04';

const ALLOWED_ORIGIN_PATTERNS = [
  // Previews gerados pelo projeto Brindes Sicoob na Vercel. O prefixo
  // específico impede que qualquer outro projeto *.vercel.app seja aceito.
  /^https:\/\/brindes-sicoob-v2(?:-[a-z0-9-]+)?\.vercel\.app$/i,
  new RegExp(`^https://id-preview--${LOVABLE_PROJECT_ID}\\.lovable\\.app$`, 'i'),
  new RegExp(`^https://${LOVABLE_PROJECT_ID}\\.lovableproject\\.com$`, 'i'),
  /^http:\/\/localhost(?::\d+)?$/i,
  /^http:\/\/127\.0\.0\.1(?::\d+)?$/i,
];

const CORS_HEADERS_BASE = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-application-name, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version, x-request-id, x-contract-version, x-client-timestamp, traceparent, tracestate, baggage',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Max-Age': '86400',
};

function isAllowedOrigin(origin: string): boolean {
  return EXACT_ALLOWED_ORIGINS.has(origin) || ALLOWED_ORIGIN_PATTERNS.some((pattern) => pattern.test(origin));
}

/**
 * Returns CORS headers with origin validation.
 * If the request origin is in the allowlist, it is reflected back.
 * Otherwise no `Access-Control-Allow-Origin` at all is returned, which is what
 * actually blocks the browser (`null` or any foreign value would still block,
 * but announcing the Lovable origin promoted it: any request without a
 * recognised Origin received permission for the app we are trying to retire).
 * EDG-39.
 */
export function getCorsHeaders(req?: Request): Record<string, string> {
  const origin = req?.headers.get('Origin') || req?.headers.get('origin') || '';
  if (!origin || !isAllowedOrigin(origin)) {
    return { ...CORS_HEADERS_BASE };
  }

  return {
    ...CORS_HEADERS_BASE,
    'Access-Control-Allow-Origin': origin,
  };
}

/**
 * Handle CORS preflight (OPTIONS) request.
 * Returns a Response if it's an OPTIONS request, null otherwise.
 */
export function handleCorsPreflightIfNeeded(req: Request): Response | null {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: getCorsHeaders(req) });
  }
  return null;
}

/**
 * Valor inicial seguro para quem precisa de um objeto de cabeçalhos antes de
 * conseguir olhar a requisição (fallback de inicialização, guarda de erro).
 *
 * Existe porque alguns handlers começavam com `Access-Control-Allow-Origin: '*'`
 * nessa posição: se a montagem per-request falhasse, a função passava a aceitar
 * qualquer origem — o modo de falha abria em vez de fechar. Aqui a falha fecha:
 * sem `Request`, `getCorsHeaders` devolve a origem de fallback da allowlist.
 *
 * Não confundir com `publicCorsHeaders`, que é o curinga deliberado para
 * endpoint realmente público.
 */
export const restrictiveCorsHeaders: Record<string, string> = getCorsHeaders();

/**
 * Legacy wildcard CORS headers for public-facing endpoints
 * (webhooks, public quote views, public kit views).
 * Use sparingly — only for endpoints that MUST be accessible from any origin.
 */
/**
 * @deprecated Use getCorsHeaders(req) instead. Kept only for legacy webhooks
 * that genuinely need wildcard access (e.g., third-party callbacks without Origin header).
 * For all browser-facing endpoints, ALWAYS use getCorsHeaders(req).
 */
export const publicCorsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version, x-request-id, x-contract-version, x-client-timestamp, traceparent, tracestate, baggage',
};
