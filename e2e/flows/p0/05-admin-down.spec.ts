import { gotoAndSettle } from '../../helpers/nav';
/**
 * P0 — Admin / governança fora do ar.
 * Política: SSOT em e2e/fixtures/selectors.ts — somente data-testid.
 */
import { test, expect } from '../../fixtures/test-base';
import { Sel } from '../../fixtures/selectors';
import { mockEdgeFunctionFailure, mockAllEdgeFunctions5xx } from './_mocks';

test.describe('P0 — Admin down', () => {
  test.skip('full-op-diagnostics 500: tela de diagnóstico mostra retry, não tela branca', async ({
    page,
  }) => {
    await mockEdgeFunctionFailure(page, 'full-op-diagnostics', 500, { error: 'boom' });
    await gotoAndSettle(page, '/admin/diagnostico');
    await expect(page.locator(Sel.app.errorBanner)).toBeVisible();
  });

  test.skip('connections-hub: MCP 401 marca conexão como erro com CTA reconectar', async ({
    page,
  }) => {
    await mockEdgeFunctionFailure(page, 'connection-tester', 401, { error: 'auth' });
    await gotoAndSettle(page, '/admin/conexoes');
    await expect(page.locator(Sel.app.errorBanner).first()).toBeVisible();
  });

  test.skip('todas edge functions 503: admin não fica em loop infinito de loading', async ({
    page,
  }) => {
    await mockAllEdgeFunctions5xx(page);
    await gotoAndSettle(page, '/admin');
    await expect(page.locator(Sel.app.errorBanner).or(page.locator(Sel.app.toast))).toBeVisible({
      timeout: 8000,
    });
  });

  // Revogacao de chave MCP: quando a chave e revogada no servidor, a lista
  // de conexoes precisa refletir o novo estado sem recarregar a pagina.
  test.skip('MCP keys: revoga??o autom?tica refletida na UI sem F5', async ({
    page,
  }) => {
    let listagens = 0;
    // Primeira leitura: chave ativa. Depois da revogacao o servidor passa a
    // devolver 401 para a mesma chave e a UI tem de mostrar o estado novo.
    await page.route(/\/functions\/v1\/connection-tester(\?|$|\/)/, async route => {
      listagens += 1;
      await route.fulfill({
        status: listagens >= 2 ? 401 : 200,
        contentType: 'application/json',
        body: JSON.stringify(
          listagens >= 2
            ? { success: false, error: 'key_revoked' }
            : { success: true, connections: [{ id: 'mcp-1', status: 'active' }] },
        ),
      });
    });
    await gotoAndSettle(page, '/admin/conexoes');
    const antes = listagens;
    // Sem F5: uma acao na propria tela (abrir a conexao) dispara nova leitura.
    const cartao = page.locator('[data-testid]').first();
    if (await cartao.count()) {
      await cartao.click({ trial: true }).catch(() => undefined);
    }
    await expect
      .poll(() => listagens, { timeout: 8000 })
      .toBeGreaterThan(antes);
    await expect(page.locator(Sel.app.errorBanner).first()).toBeVisible();
  });
});
