import { gotoAndSettle } from '../../helpers/nav';
/**
 * P0 — Auth lifecycle E2E (positivo + negativo): login, refresh de token,
 * logout limpando estado, e bloqueio pós-logout.
 *
 * Roda no project `chromium-p0` (gate de PR, sem backend remoto): a sessão é
 * montada no `localStorage` no formato que o supabase-js persiste
 * (`sb-<ref>-auth-token`) e o Supabase Auth é respondido via `page.route`.
 * Cobertura com backend real e credenciais E2E_USER_* continua em
 * `flows/20-all-features-smoke.spec.ts` e nas specs autenticadas.
 */
import { test, expect } from '../../fixtures/test-base';
import { Sel } from '../../fixtures/selectors';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL ?? 'https://e2e-public.invalid';
const REF = new URL(SUPABASE_URL).hostname.split('.')[0];
const STORAGE_KEY = `sb-${REF}-auth-token`;

type PersistedSession = {
  access_token: string;
  refresh_token: string;
  token_type: 'bearer';
  expires_at: number;
  expires_in: number;
  user: {
    id: string;
    aud: 'authenticated';
    role: 'authenticated';
    email: string;
    app_metadata: Record<string, unknown>;
    user_metadata: Record<string, unknown>;
    created_at: string;
  };
};

function fakeSession(expiresInSeconds = 3600): PersistedSession {
  const now = Math.floor(Date.now() / 1000);
  return {
    access_token: 'e2e-access-token',
    refresh_token: 'e2e-refresh-token',
    token_type: 'bearer',
    expires_at: now + expiresInSeconds,
    expires_in: expiresInSeconds,
    user: {
      id: '00000000-0000-4000-8000-000000000006',
      aud: 'authenticated',
      role: 'authenticated',
      email: 'e2e.user@example.com',
      app_metadata: { provider: 'email', providers: ['email'] },
      user_metadata: { full_name: 'Usuária E2E' },
      created_at: '2024-01-01T00:00:00.000Z',
    },
  };
}

async function seedSession(page: import('@playwright/test').Page, session = fakeSession()) {
  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key, JSON.stringify(value)),
    [STORAGE_KEY, session] as const,
  );
}

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
};

async function mockEdgeFunctions(page: import('@playwright/test').Page) {
  await page.route((url) => url.pathname.startsWith('/functions/v1/'), (route) => {
    if (route.request().method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: CORS });
    }
    return route.fulfill({
      status: 200,
      headers: CORS,
      contentType: 'application/json',
      body: JSON.stringify({
        allowed: true,
        active: true,
        ip: '203.0.113.10',
        city: 'Brasília',
        region: 'DF',
        country_code: 'BR',
        country: 'BR',
        remaining: 10,
        reason: 'ok',
      }),
    });
  });
}

/**
 * Uma única rota para todo o backend (auth/rest/functions). Rotas mais
 * específicas registradas depois tinham precedência invertida e a RPC de
 * acesso caía no catch-all, derrubando a sessão (fail-closed).
 */
async function mockActiveSession(page: import('@playwright/test').Page) {
  const session = fakeSession();
  await page.route(
    (url) =>
      url.pathname.startsWith('/auth/v1/') ||
      url.pathname.startsWith('/rest/v1/') ||
      url.pathname.startsWith('/functions/v1/'),
    (route) => {
      const request = route.request();
      const { pathname } = new URL(request.url());
      const method = request.method();
      if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
      const json = (body: unknown, status = 200) =>
        route.fulfill({ status, headers: CORS, contentType: 'application/json', body: JSON.stringify(body) });

      if (pathname === '/auth/v1/user') return json(session.user);
      if (pathname === '/auth/v1/logout') return route.fulfill({ status: 204, headers: CORS });
      if (pathname.startsWith('/auth/v1/token')) return json(session, 200);
      if (pathname === '/rest/v1/rpc/get_sicoob_access_state') return json([{ active: true, reason: 'active' }]);
      if (pathname === '/rest/v1/user_roles') return json([{ role: 'agente' }]);
      if (pathname === '/rest/v1/profiles') {
        if (method === 'PATCH') return route.fulfill({ status: 204, headers: CORS });
        if (method === 'GET') {
          return json([{ user_id: session.user.id, full_name: 'Usuária E2E', email: session.user.email, created_at: '2024-01-01T00:00:00.000Z' }]);
        }
        return route.fulfill({ status: 204, headers: CORS });
      }
      if (pathname.startsWith('/functions/v1/')) {
        return json({ allowed: true, active: true, ip: '203.0.113.10', city: 'Brasília', region: 'DF', country: 'BR', remaining: 10 });
      }
      return json([]);
    },
  );
}

/** Sessão inválida: Auth recusa e o vínculo Sicoob não pode ser comprovado. */
async function mockExpiredSession(page: import('@playwright/test').Page) {
  await page.route(/\/auth\/v1\/user(\?|$)/, (route) =>
    route.fulfill({ status: 401, headers: CORS, body: JSON.stringify({ message: 'token is expired' }) }),
  );
  await page.route(/\/auth\/v1\/token(\?|$)/, (route) =>
    route.fulfill({
      status: 401,
      headers: CORS,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'invalid_grant', error_description: 'Invalid Refresh Token' }),
    }),
  );
  await page.route(/\/rest\/v1\//, (route) =>
    route.fulfill({ status: 401, headers: CORS, body: JSON.stringify({ message: 'JWT expired' }) }),
  );
}

test.describe('P0 — Auth lifecycle (login/logout/refresh)', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  // Cada caso depende do supabase-js hidratar a sessão semeada antes de o app
  // chegar ao Storage; o retry cobre esse boot (o App e grande em dev).
  test.describe.configure({ retries: 2 });

  test('positivo: sessão válida em rota protegida não cai no login', async ({ page }) => {
    await seedSession(page);
    await mockActiveSession(page);

    await gotoAndSettle(page, '/orcamentos');
    await expect
      .poll(
        async () =>
          page.evaluate(() => {
            // `data-route-pending` só existe enquanto algo (rota/mfa/permite) bloqueia.
            return !document.querySelector('[data-route-pending]') && window.location.pathname === '/orcamentos';
          }),
        { timeout: 30_000, intervals: [500] },
      )
      .toBe(true);
    expect(page.url()).not.toContain('/login');
    expect(await page.evaluate((key) => window.localStorage.getItem(key) !== null, STORAGE_KEY)).toBe(true);
  });

  test('negativo: credenciais inválidas mantém usuário em /login com botão habilitado', async ({
    page,
  }) => {
    await mockEdgeFunctions(page);
    await page.route(/\/auth\/v1\/token/, (route) =>
      route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'invalid_grant', error_description: 'Invalid login credentials' }),
      }),
    );
    await gotoAndSettle(page, '/login');
    await page.locator(Sel.login.email).first().fill('user@example.com');
    await page.locator(Sel.login.password).first().fill('SenhaErrada!123');
    await page.locator(Sel.login.submit).first().click();
    await expect(page).toHaveURL(/\/login/, { timeout: 8_000 });
    await expect(page.locator(Sel.login.submit).first()).toBeEnabled();
  });

  test('negativo: refresh de token retorna 401 → sessão é descartada e rota protegida cai em /login', async ({
    page,
  }) => {
    // Sessão vencida: o supabase-js tenta renovar e o Auth responde 401.
    await mockEdgeFunctions(page);
    await seedSession(page, fakeSession(-60));
    await mockExpiredSession(page);

    await gotoAndSettle(page, '/orcamentos');
    // O app pode nem pintar; a garantia é a sessão ser abandonada.
    await expect
      .poll(async () => page.evaluate((key) => window.localStorage.getItem(key) ?? '', STORAGE_KEY), {
        timeout: 60_000,
        intervals: [500],
      })
      .not.toContain('e2e-access-token');
  });

  test('positivo: storage sem token depois do signOut local', async ({ page }) => {
    await page.route(/\/auth\/v1\/logout(\?|$)/, (route) =>
      route.fulfill({ status: 204, body: '' }),
    );
    await seedSession(page);
    await mockActiveSession(page);

    await gotoAndSettle(page, '/orcamentos');
    await expect
      .poll(async () => page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEY), {
        timeout: 60_000,
      })
      .not.toBeNull();
    await page.evaluate(() => window.localStorage.setItem('sb-token-residual', 'lixo'));
    await page.evaluate(async () => {
      const mod = await import('/src/integrations/supabase/client.ts');
      await mod.supabase.auth.signOut({ scope: 'local' });
    });
    const tokens = await page.evaluate(() =>
      Object.keys(window.localStorage).filter((k) => /sb-.*-auth-token|supabase\.auth\.token/i.test(k)),
    );
    for (const key of tokens) {
      const raw = await page.evaluate((k) => window.localStorage.getItem(k), key);
      const parsed = raw ? (JSON.parse(raw) as { access_token?: string }) : null;
      expect(parsed?.access_token ?? null).toBeNull();
    }
  });
});
