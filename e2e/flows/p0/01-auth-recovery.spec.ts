import { expectOnRoute, gotoAndSettle } from '../../helpers/nav';
/**
 * P0 — Auth recovery: sessão expirada, auth offline, logout global.
 * Política: SSOT em e2e/fixtures/selectors.ts — somente data-testid.
 */
import { test, expect } from '../../fixtures/test-base';
import { Sel } from '../../fixtures/selectors';
import { mockSessionExpired } from './_mocks';

const TEST_EMAIL = 'user@example.com';
const TEST_PASSWORD = 'Senha123!';

test.describe('P0 — Auth recovery', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('login: auth retornando 503 mostra erro amigável e mantém form interativo', async ({
    page,
  }) => {
    await page.route(/\/auth\/v1\/token/, (route) =>
      route.fulfill({ status: 503, body: JSON.stringify({ error: 'service_unavailable' }) }),
    );
    await gotoAndSettle(page, '/login');
    await page.locator(Sel.login.email).fill(TEST_EMAIL);
    await page.locator(Sel.login.password).fill(TEST_PASSWORD);
    await page.locator(Sel.login.submit).first().click();
    await expect(page.locator(Sel.app.errorBanner).or(page.locator(Sel.app.toast))).toBeVisible();
    await expect(page.locator(Sel.login.submit).first()).toBeEnabled();
  });

  test('sessão expirada durante navegação redireciona para /login', async ({
    page,
  }) => {
    await gotoAndSettle(page, '/produtos');
    await mockSessionExpired(page);
    // Navegação SPA: a guarda reavalia a sessão sem recarregar o documento.
    await page.evaluate(() => window.history.pushState({}, '', '/favoritos'));
    await page.evaluate(() => window.dispatchEvent(new PopStateEvent('popstate')));
    // A origem vai em `location.state` (ProtectedRoute), não em query string.
    await expectOnRoute(page, '/login');
  });

  // VAR-156: este caso se chamava "force-global-logout encerra todas as abas
  // em < 5 s" e provava o contrario — abria uma aba sem sessao e so conferia
  // o redirect para /login. Nada de logout global era exercitado. O contrato
  // de seguranca do dialogo (token obrigatorio, corpo por alcance, erro
  // virando toast) agora esta em
  // tests/components/admin/security/ForceGlobalLogoutDialog.test.tsx, que roda
  // sem backend. Aqui fica so o que este job publico consegue provar.
  test('rota protegida sem sessao redireciona qualquer aba para /login', async ({ context }) => {
    const second = await context.newPage();
    await gotoAndSettle(second, '/produtos');
    await expect(second).toHaveURL(/\/login/, { timeout: 5000 });
  });
});
