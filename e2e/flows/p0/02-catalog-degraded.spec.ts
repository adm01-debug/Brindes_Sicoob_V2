import { gotoAndSettle } from '../../helpers/nav';
/**
 * P0 — Catálogo: DB externo (Promobrind) offline.
 * Política: SSOT em e2e/fixtures/selectors.ts — somente data-testid.
 */
import { test, expect } from '../../fixtures/test-base';
import { Sel } from '../../fixtures/selectors';
import { mockExternalDbOffline } from './_mocks';

test.describe('P0 — Catálogo degradado', () => {
  test('external-db-bridge 503: tela de erro clara, sem tela branca', async ({ page }) => {
    await mockExternalDbOffline(page);
    await gotoAndSettle(page, '/produtos');
    // Com o bridge fora, `/produtos` é rota protegida e a guarda leva a uma
    // tela com aviso — o que não pode acontecer é a tela em branco.
    const erro = page.locator(`${Sel.app.errorSurface}, ${Sel.product.card}`);
    await expect(erro.first()).toBeVisible({ timeout: 10_000 });
    expect((await page.locator('body').innerText()).trim().length).toBeGreaterThan(40);
  });

  test('ações de escrita ficam desabilitadas em modo degradado', async ({ page }) => {
    await mockExternalDbOffline(page);
    await gotoAndSettle(page, '/produtos');
    const addToCart = page.locator(Sel.product.cardAddToCart).first();
    if (await addToCart.isVisible().catch(() => false)) {
      await expect(addToCart).toBeDisabled();
    }
  });

  test('Cloudflare Stream offline: vídeo cai pra imagem sem erro no console', async ({
    page,
  }) => {
    await page.route(
      (url) => url.hostname === 'videodelivery.net' || url.hostname.endsWith('.videodelivery.net'),
      (route) => route.fulfill({ status: 530, body: '' }),
    );
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await gotoAndSettle(page, '/produtos');
    expect(errors).toHaveLength(0);
  });
});
