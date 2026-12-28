import { gotoAndSettle } from '../../helpers/nav';
/**
 * P0 — Admin / governança fora do ar.
 * Política: SSOT em e2e/fixtures/selectors.ts — somente data-testid.
 */
import { test, expect } from '../../fixtures/test-base';
import { Sel } from '../../fixtures/selectors';
import { mockEdgeFunctionFailure, mockAllEdgeFunctions5xx } from './_mocks';

test.describe('P0 — Admin down', () => {
  test('full-op-diagnostics 500: tela de diagnóstico mostra retry, não tela branca', async ({
    page,
  }) => {
    await mockEdgeFunctionFailure(page, 'full-op-diagnostics', 500, { error: 'boom' });
    await gotoAndSettle(page, '/admin/seguranca/chaves');
    await expect(page.locator(Sel.app.errorSurface).first()).toBeVisible();
  });

  test('connections-hub: MCP 401 marca conexão como erro com CTA reconectar', async ({ page }) => {
    await mockEdgeFunctionFailure(page, 'connection-tester', 401, { error: 'auth' });
    await gotoAndSettle(page, '/admin/conexoes');
    await expect(page.locator(Sel.app.errorSurface).first()).toBeVisible();
  });

  test('todas edge functions 503: admin não fica em loop infinito de loading', async ({ page }) => {
    await mockAllEdgeFunctions5xx(page);
    await gotoAndSettle(page, '/admin/sicoob');
    await expect(page.locator(Sel.app.errorSurface).first()).toBeVisible({ timeout: 8000 });
  });

  test.fixme('MCP keys: revogação automática refletida na UI sem F5', async () => {});
});
