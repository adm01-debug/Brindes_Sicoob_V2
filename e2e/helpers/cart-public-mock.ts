/**
 * Harness compartilhado dos specs públicos que exercitam o painel do carrinho
 * com a rede mockada (sessão sintética, REST/Edge/Auth respondidos no browser).
 *
 * Extraído de `cart-scroll-janela-baixa.spec.ts` quando o ensaio de 320 px e
 * teclado (PLB-53) passou a precisar do mesmo cenário: duplicar 190 linhas de
 * mock em dois arquivos faria os dois divergirem no primeiro ajuste.
 *
 * Nada aqui é conta real de QA: o JWT é sintético e todo o REST é respondido
 * por `page.route`, então roda no project `chromium-public`.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import type { Page, Route } from '@playwright/test';


/**
 * Lê `VITE_SUPABASE_URL` do `.env.production` como o shell leria: aspas fora e
 * comentário no fim descartado (o `webServer` faz `source` do arquivo).
 */
export function envProductionUrl(): string | undefined {
  try {
    const file = readFileSync(resolve(process.cwd(), '.env.production'), 'utf8');
    const line = file.split(/\r?\n/).find((candidate) => candidate.trim().startsWith('VITE_SUPABASE_URL='));
    if (!line) return undefined;
    const raw = line.slice(line.indexOf('=') + 1).trim();
    const quote = raw[0];
    if (quote === '"' || quote === "'") {
      const end = raw.indexOf(quote, 1);
      return end === -1 ? raw.slice(1) : raw.slice(1, end);
    }
    return raw.split(/\s+#/)[0].trim() || undefined;
  } catch {
    // Sem `.env.production` (CI): o servidor usa o env do processo.
    return undefined;
  }
}

/** `supabase-js` guarda a sessão em `sb-<ref>-auth-token`, então o ref precisa acompanhar o servidor em uso. */
export function projectRefOf(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url.trim()).hostname.split('.')[0];
  } catch {
    return undefined;
  }
}

/**
 * Mesma precedência do `webServer` (`playwright.config.ts`): o `.env.production`
 * local (quando existe) vence o env do processo, que no CI é
 * `https://e2e-public.invalid`. Um valor inválido nunca derruba a coleta: cai
 * para o próximo candidato.
 */
const PROJECT_REF = projectRefOf(envProductionUrl()) ?? projectRefOf(process.env.VITE_SUPABASE_URL) ?? 'e2e-public';
const USER_ID = 'e2e-cart-scroll-user';
const PA_ID = 'e2e-cart-scroll-pa';

/** Contas de uma sessão Supabase válida do ponto de vista do cliente. */
export function fakeSession() {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    sub: USER_ID,
    email: 'e2e-cart-scroll@example.test',
    role: 'authenticated',
    aud: 'authenticated',
    iat: now,
    exp: now + 7200,
    user_metadata: { full_name: 'Vendedor E2E' },
  };
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const accessToken = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.assinatura-e2e`;
  return {
    access_token: accessToken,
    token_type: 'bearer',
    expires_in: 7200,
    expires_at: now + 7200,
    refresh_token: 'refresh-e2e',
    user: {
      id: USER_ID,
      email: payload.email,
      role: 'authenticated',
      aud: 'authenticated',
      user_metadata: payload.user_metadata,
      app_metadata: { provider: 'email' },
      created_at: new Date(now * 1000).toISOString(),
    },
  };
}

/**
 * Injeta a sessão antes do primeiro script da página. `supabase-js` lê
 * `sb-<ref>-auth-token` do localStorage e considera a sessão válida enquanto
 * o `exp` não passa — nenhum token real é necessário porque a rede é mockada.
 */
export async function installFakeSession(page: Page) {
  const session = JSON.stringify(fakeSession());
  await page.addInitScript(
    ([key, value]) => {
      window.localStorage.setItem(key, value);
    },
    [`sb-${PROJECT_REF}-auth-token`, session],
  );
}

export const LONG_LIST_LENGTH = 3; // limite do banco por vendedor
export const ACTIVE_CART_ITEMS = 5; // prévia mostra no máximo 5 itens

export function makeCart(index: number) {
  return {
    id: `e2e-cart-${index}`,
    seller_id: USER_ID,
    company_id: `e2e-company-${index}`,
    company_name: `Cooperativa ${index}`,
    company_location: 'Cuiabá/MT',
    company_logo_url: null,
    notes: null,
    status: 'novo',
    created_at: '2026-11-23T10:00:00Z',
    updated_at: '2026-11-23T10:00:00Z',
  };
}

export function makeItem(cartIndex: number, itemIndex: number) {
  return {
    id: `e2e-item-${cartIndex}-${itemIndex}`,
    cart_id: `e2e-cart-${cartIndex}`,
    product_id: `e2e-product-${cartIndex}-${itemIndex}`,
    product_name: `Produto ${cartIndex}.${itemIndex}`,
    product_sku: `SKU-${cartIndex}-${itemIndex}`,
    product_image_url: null,
    product_price: 10 + itemIndex,
    quantity: 1,
    color_name: null,
    color_hex: null,
    notes: null,
    sort_order: itemIndex,
  };
}

/**
 * `PostgREST` devolve um objeto (não uma lista) quando o cliente pede
 * `.single()`/`.maybeSingle()` — o pedido vem no header Accept. Entregar lista
 * aí faz o `postgrest-js` não desembrulhar o registro e o perfil fica nulo.
 */
function wantsSingleRow(route: Route) {
  const accept = route.request().headers()['accept'] ?? '';
  return accept.includes('application/vnd.pgrst.object+json');
}

function json(route: Route, body: unknown[]) {
  const single = wantsSingleRow(route);
  const payload = single && body.length === 1 ? body[0] : body;
  return route.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: { 'content-range': `0-${body.length - 1}/${body.length}` },
    body: JSON.stringify(payload),
  });
}

/**
 * Um único ponto de mock para REST/Edge/Auth. O catálogo e os widgets do
 * header pedem dezenas de recursos; devolver lista vazia para o que não é
 * relevante mantém o cenário focado no painel do carrinho.
 */
export async function mockBackend(page: Page, itemsByCart: number[] = [ACTIVE_CART_ITEMS, 0, 0]) {
  const carts = Array.from({ length: LONG_LIST_LENGTH }, (_, index) => makeCart(index));
  const items = itemsByCart.flatMap((count, cartIndex) =>
    Array.from({ length: count }, (_, index) => makeItem(cartIndex, index)),
  );

  await page.route('**/auth/v1/**', (route) => {
    const url = route.request().url();
    if (url.includes('/auth/v1/user')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(fakeSession().user),
      });
    }
    if (url.includes('/auth/v1/logout')) return route.fulfill({ status: 204, body: '' });
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(fakeSession()) });
  });

  await page.route('**/functions/v1/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [], count: 0 }) }),
  );

  await page.route('**/rest/v1/**', (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;

    // O RPC que libera o acesso é POST: precisa responder antes do corte de
    // escrita, senão o AuthContext encerra a sessão por "missing_access_state".
    if (path.includes('/rest/v1/rpc/get_sicoob_access_state')) {
      return json(route, [{ active: true, reason: 'active' }]);
    }
    if (route.request().method() !== 'GET') {
      return route.fulfill({ status: 204, body: '' });
    }
    if (path.endsWith('/rest/v1/user_roles')) return json(route, [{ role: 'vendedor' }]);
    if (path.endsWith('/rest/v1/profiles')) {
      return json(route, [{
        id: 'e2e-profile',
        user_id: USER_ID,
        full_name: 'Vendedor E2E',
        email: 'e2e-cart-scroll@example.test',
        role: 'vendedor',
        pa_id: PA_ID,
      }]);
    }
    if (path.endsWith('/rest/v1/pa_budgets')) {
      return json(route, [{
        id: 'e2e-budget',
        pa_id: PA_ID,
        ano: new Date().getFullYear(),
        mes: new Date().getMonth() + 1,
        verba_total: 5000,
        verba_planejada: 5000,
        verba_consumida: 1000,
        verba_reservada: 0,
        verba_comprometida: 0,
      }]);
    }
    if (path.endsWith('/rest/v1/seller_carts')) return json(route, carts);
    if (path.endsWith('/rest/v1/seller_cart_items')) return json(route, items);

    return json(route, []);
  });
}
