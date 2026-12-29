/**
 * Helpers de mock para skeletons P0 Playwright.
 *
 * Usa `page.route()` para interceptar chamadas a edge functions e webhooks
 * sem tocar o backend real. Cada helper foca em um cenário do RUNBOOK P0.
 */
import type { Page } from "@playwright/test";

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
