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
 * Falha da sincronização do orçamento com o CRM.
 *
 * O front chama a edge `sync-quote-bitrix` (`src/services/quoteCrmSync.ts:46,52`),
 * não `bitrix-sync`: nenhum código do app invoca `bitrix-sync` para orçamento,
 * então interceptar esse nome não interceptava nada.
 */
export async function mockBitrixWebhookFail(page: Page) {
  return mockEdgeFunctionFailure(page, "sync-quote-bitrix", 502, {
    error: "Não foi possível sincronizar este orçamento com o CRM.",
    code: "BAD_GATEWAY",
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
