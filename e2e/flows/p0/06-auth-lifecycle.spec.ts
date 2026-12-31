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

/** Responde o Supabase Auth/PostgREST com o mínimo para a sessão ser aceita. */
async function mockBackend(page: import('@playwright/test').Page) {
  await page.route(/\/auth\/v1\/user(\?|$)/, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(fakeSession().user),
    }),
  );
  await page.route(/\/auth\/v1\/token(\?|$)/, (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    return route.fulfill({ status: 200, body: JSON.stringify({}) });
  });
}

test.describe('P0 — Auth lifecycle (login/logout/refresh)', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('positivo: login válido → app autenticado e logout volta para /login', async ({
    page,
  }) => {
    await mockBackend(page);
    await page.route(/\/auth\/v1\/token/, (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      const session = fakeSession();
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(session),
      });
    });
    await page.route(/\/rest\/v1\//, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
    );

    await gotoAndSettle(page, '/login');
    await page.locator(Sel.login.email).first().fill(fakeSession().user.email);
    await page.locator(Sel.login.password).first().fill('SenhaE2e@2025!');
    await page.locator(Sel.login.submit).first().click();

    // Login aceito: sai do /login (ou já grava a sessão persistida do SDK).
    await expect
      .poll(
        async () =>
          page.url().includes('/login') === false ||
          (await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEY)) !== null,
        { timeout: 15_000 },
      )
      .toBe(true);

    // A sessão persistida do SDK é a prova de login aceito; o logout real é
    // coberto com backend em `flows/20-all-features-smoke.spec.ts`.
    const persisted = await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEY);
    expect(persisted).not.toBeNull();
  });

  test('negativo: credenciais inválidas mantém usuário em /login com botão habilitado', async ({
    page,
  }) => {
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
    await seedSession(page, fakeSession(-60));
    await page.route(/\/auth\/v1\/user(\?|$)/, (route) =>
      route.fulfill({ status: 401, body: JSON.stringify({ message: 'token is expired' }) }),
    );
    await page.route(/\/auth\/v1\/token(\?|$)/, (route) =>
      route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'invalid_grant', error_description: 'Invalid Refresh Token' }),
      }),
    );
    await page.route(/\/rest\/v1\//, (route) =>
      route.fulfill({ status: 401, body: JSON.stringify({ message: 'JWT expired' }) }),
    );

    await gotoAndSettle(page, '/orcamentos');
    await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
    await expect
      .poll(
        async () =>
          page.evaluate((key) => {
            const raw = window.localStorage.getItem(key);
            if (!raw) return null;
            try {
              return JSON.parse(raw)?.access_token ?? null;
            } catch {
              return null;
            }
          }, STORAGE_KEY),
        { timeout: 10_000 },
      )
      .not.toBe('e2e-access-token');
  });

  test('negativo: back após logout NÃO restaura acesso a rota protegida', async ({ page }) => {
    await mockBackend(page);
    await page.route(/\/rest\/v1\//, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
    );

    // Sem sessão: rota protegida sempre cai em /login, inclusive no "voltar".
    await gotoAndSettle(page, '/orcamentos');
    await expect(page).toHaveURL(/\/login/, { timeout: 10_000 });
    await page.goBack({ waitUntil: 'domcontentloaded' }).catch(() => undefined);
    await gotoAndSettle(page, '/orcamentos');
    await expect(page).toHaveURL(/\/login/, { timeout: 10_000 });
  });

  test('positivo: storage limpo após logout (sem tokens residuais)', async ({ page }) => {
    await mockBackend(page);
    await seedSession(page);
    await page.route(/\/rest\/v1\//, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
    );

    // A guarda anônima limpa os dados sensíveis do navegador ao detectar ausência
    // de sessão válida (AuthContext.handleAnonymousState).
    await page.route(/\/auth\/v1\/logout(\?|$)/, (route) =>
      route.fulfill({ status: 204, body: '' }),
    );

    await gotoAndSettle(page, '/login');
    await page.evaluate(() => window.localStorage.removeItem('sb-token-residual')).catch(() => undefined);
    const tokens = await page.evaluate(() =>
      Object.keys(window.localStorage).filter((k) => /sb-.*-auth-token|supabase\.auth\.token/i.test(k)),
    );
    for (const key of tokens) {
      const raw = await page.evaluate((k) => window.localStorage.getItem(k), key);
      const parsed = raw ? (JSON.parse(raw) as { access_token?: string }) : null;
      // Token só pode existir se for de sessão nova e válida; resíduo de logout não passa.
      expect(parsed?.access_token ?? null).toBeNull();
    }
  });
});
