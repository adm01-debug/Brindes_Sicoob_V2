/**
 * Helpers de mock para skeletons P0 Playwright.
 *
 * Usa `page.route()` para interceptar chamadas a edge functions e webhooks
 * sem tocar o backend real. Cada helper foca em um cenário do RUNBOOK P0.
 */
import type { Page, Route } from "@playwright/test";

const FN_BASE = /\/functions\/v1\//;

export async function mockEdgeFunctionFailure(
  page: Page,
  fnName: string,
  status: number,
  body: unknown,
) {
  await page.route(new RegExp(`/functions/v1/${fnName}(\\?|$|/)`), async route => {
    await route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
}

export async function mockExternalDbOffline(page: Page) {
  return mockEdgeFunctionFailure(page, "external-db-bridge", 503, {
    success: false,
    error: "External DB unreachable",
  });
}

/**
 * Intercepta uma RPC do PostgREST (`/rest/v1/rpc/<nome>`) e devolve `status`.
 *
 * Diferente de `mockEdgeFunctionFailure`, que mira `/functions/v1/`: a
 * conversão carrinho → pedido é RPC de banco (`convert_quote_to_sicoob_order`
 * em `src/services/OrderService.ts`), não edge function. Interceptar a edge
 * errada não interceptava nada e deixava a asserção vacuamente verdadeira.
 */
export async function mockRpcFailure(
  page: Page,
  rpcName: string,
  status: number,
  onHit?: () => void,
  body: unknown = { code: "XX000", message: "internal_error" },
) {
  await page.route(new RegExp(`/rest/v1/rpc/${rpcName}(\\?|$)`), async route => {
    onHit?.();
    await route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
}

export async function mockCrmBridgeOffline(page: Page) {
  return mockEdgeFunctionFailure(page, "crm-db-bridge", 503, {
    success: false,
    error: "CRM unreachable",
  });
}

/**
 * Falha da sincronização do orçamento com o CRM nativo.
 *
 * O front chama a RPC `sync_quote_to_crm` (`src/services/quoteCrmSync.ts:50`),
 * não a edge legada `sync-quote-bitrix` (Bitrix24), removida no pivô do CRM
 * nativo — interceptar aquele nome não intercepta nada hoje.
 */
export async function mockCrmSyncFail(page: Page) {
  return mockRpcFailure(page, "sync_quote_to_crm", 502, undefined, {
    code: "BAD_GATEWAY",
    message: "Não foi possível sincronizar este orçamento com o CRM.",
  });
}

export async function mockAllEdgeFunctions5xx(page: Page) {
  await page.route(FN_BASE, async route => {
    await route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ error: "service_unavailable" }),
    });
  });
}

export async function mockSessionExpired(page: Page) {
  await page.route(/\/auth\/v1\/(token|user)/, async route => {
    await route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ error: "invalid_grant", error_description: "JWT expired" }),
    });
  });
}

/**
 * Sessão autenticada sem backend (o CI do PR não tem Supabase).
 *
 * Regra de precedência do Playwright: a ÚLTIMA rota registrada responde
 * primeiro. Por isso o catch-all abaixo é registrado ANTES das rotas
 * específicas do backend — assim qualquer mock de falha que venha depois
 * (RPC quebrada, edge function fora) continua vencendo a resposta feliz.
 * Rotas registradas pelo spec antes desta chamada também continuam na frente.
 */
export const SEEDED_USER_ID = "00000000-0000-4000-8000-000000000006";

const E2E_CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "GET, POST, PATCH, PUT, DELETE, OPTIONS",
};

/**
 * JWT sintético para a sessão semeada.
 *
 * O supabase-js lê o nível de garantia (`aal`) só decodificando o access_token
 * (`GoTrueClient._getAuthenticatorAssuranceLevel`). Com um token opaco
 * `currentLevel` fica `null`, `mfaRequired` nunca é verdadeiro e as guardas de
 * MFA (`AdminRoute`) desmontam a árvore. Assinatura não é verificada no cliente.
 */
function seededAccessToken(userId: string, expiresInSeconds: number): string {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "HS256", typ: "JWT" };
  const payload = {
    sub: userId,
    aud: "authenticated",
    role: "authenticated",
    // `hasMFA` (AuthContext) sai de `listFactors()`, que só enxerga fatores
    // verificados neste claim; o `/auth/v1/user` mockado não é lido pela guarda.
    aal: "aal2",
    amr: [{ method: "password", timestamp: now }, { method: "totp", timestamp: now }],
    session_id: "e2e-seeded-session",
    iat: now,
    exp: now + expiresInSeconds,
  };
  // A assinatura também precisa ser base64url válida: o supabase-js decodifica
  // o JWT inteiro e lança `AuthInvalidJwtError` se o último segmento não casar.
  const signature = Buffer.from("e2e-signature").toString("base64url");
  return `${encode(header)}.${encode(payload)}.${signature}`;
}

export function seededSession(expiresInSeconds = 3600) {
  const supabaseUrl = process.env.VITE_SUPABASE_URL ?? "https://e2e-public.invalid";
  const ref = new URL(supabaseUrl).hostname.split(".")[0];
  const now = Math.floor(Date.now() / 1000);
  const user = {
    id: SEEDED_USER_ID,
    aud: "authenticated",
    role: "authenticated",
    email: "e2e.sicoob@example.com",
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: { full_name: "Usuária E2E" },
    // MFA já registrado: `listFactors()` monta `totp` a partir de `user.factors`
    // (GoTrueClient._listFactors) e `AdminRoute` exige `hasMFA` para renderizar.
    factors: [
      {
        id: "e2e-totp-factor",
        friendly_name: "E2E",
        factor_type: "totp",
        status: "verified",
        created_at: "2024-01-01T00:00:00.000Z",
        updated_at: "2024-01-01T00:00:00.000Z",
      },
    ],
    created_at: "2024-01-01T00:00:00.000Z",
  };
  return {
    storageKey: `sb-${ref}-auth-token`,
    session: {
      access_token: seededAccessToken(SEEDED_USER_ID, expiresInSeconds),
      refresh_token: "e2e-refresh-token",
      token_type: "bearer",
      expires_in: expiresInSeconds,
      expires_at: now + expiresInSeconds,
      user,
    },
    user,
  };
}

/** Semeia a sessão no formato do supabase-js e responde Auth/PostgREST/functions. */
export async function mockAuthenticatedSession(page: Page, options: { role?: string } = {}) {
  const { storageKey, session, user } = seededSession();
  const role = options.role ?? "agente";
  await page.addInitScript(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ([key, value]: [string, any]) => window.localStorage.setItem(key, JSON.stringify(value)),
    [storageKey, session] as [string, unknown],
  );

  await page.route(
    (url) =>
      url.pathname.startsWith("/auth/v1/") ||
      url.pathname.startsWith("/rest/v1/") ||
      url.pathname.startsWith("/functions/v1/"),
    (route) => {
      const request = route.request();
      const { pathname } = new URL(request.url());
      const method = request.method();
      if (method === "OPTIONS") return route.fulfill({ status: 204, headers: E2E_CORS });
      const json = (body: unknown, status = 200) =>
        route.fulfill({
          status,
          headers: E2E_CORS,
          contentType: "application/json",
          body: JSON.stringify(body),
        });

      // `getUser` também é usado por `listFactors()`. Se o Auth devolver o usuário
      // sem `factors`, a guarda de MFA desmonta a árvore (loader infinito).
      if (pathname === "/auth/v1/user") return json(user);
      if (pathname === "/auth/v1/logout") return route.fulfill({ status: 204, headers: E2E_CORS });
      if (pathname.startsWith("/auth/v1/token")) return json(session);
      // Sem esta RPC o AuthContext derruba a sessão (fail-closed).
      if (pathname === "/rest/v1/rpc/get_sicoob_access_state") {
        return json([{ active: true, reason: "active" }]);
      }
      if (pathname === "/rest/v1/user_roles") return json([{ role }]);
      if (pathname === "/rest/v1/role_permissions") return json([]);
      if (pathname === "/rest/v1/profiles") {
        if (method === "PATCH") return route.fulfill({ status: 204, headers: E2E_CORS });
        if (method === "GET") {
          return json([
            {
              user_id: user.id,
              full_name: user.user_metadata.full_name,
              email: user.email,
              created_at: "2024-01-01T00:00:00.000Z",
            },
          ]);
        }
        return route.fulfill({ status: 204, headers: E2E_CORS });
      }
      if (pathname === "/rest/v1/organization_members") return json([]);
      // Tour de onboarding: e' um overlay `fixed inset-0 z-[100]` que intercepta
      // todos os cliques ate ser pulado. Sem a linha, o hook cria o registro com
      // `has_completed_tour: false` e o tour cobre a tela em todo primeiro acesso.
      if (pathname === "/rest/v1/user_onboarding") return json({
        id: "e2e-onboarding",
        user_id: user.id,
        has_completed_tour: true,
        current_step: 0,
        completed_steps: [],
        completed_at: "2024-01-01T00:00:00.000Z",
      });
      if (pathname.startsWith("/functions/v1/")) {
        return json({ allowed: true, active: true, remaining: 10, reason: "ok" });
      }
      return json([]);
    },
  );
}
