import { gotoAndSettle } from '../../helpers/nav';
/**
 * P0 — Admin / governança fora do ar.
 * Política: SSOT em e2e/fixtures/selectors.ts — somente data-testid.
 */
import { test, expect } from '../../fixtures/test-base';
import { Sel } from '../../fixtures/selectors';
import { mockEdgeFunctionFailure, mockAllEdgeFunctions5xx, mockAuthenticatedSession } from './_mocks';

/**
 * A rota `/admin/diagnostico` citada na origem deste cenário nunca existiu
 * (`docs/execucao/lacunas-funcionalidades-2026-11-29`, VAR-161). O painel de
 * `full-op-diagnostics` mora na aba "Diagnóstico" de `/admin/seguranca/chaves`.
 */
const DIAGNOSTICS_PATH = '/admin/seguranca/chaves';

async function openDiagnosticsTab(page: import('@playwright/test').Page) {
  // A guarda de MFA do `AdminRoute` desmonta a aba ativa: o painel só monta
  // quando clicamos na aba de novo, com a página já estável.
  const tab = page.getByRole('tab', { name: /Diagnóstico/i }).first();
  await expect(tab).toBeVisible({ timeout: 15_000 });
  await tab.click();
  const run = page.getByRole('button', { name: /Executar diagnóstico/i }).first();
  await expect(run).toBeVisible({ timeout: 10_000 });
  return run;
}

test.describe('P0 — Admin down', () => {
  test('full-op-diagnostics 500: tela de diagnóstico mostra erro, não fica muda', async ({ page }) => {
    await mockAuthenticatedSession(page, { role: 'dev' });
    await mockEdgeFunctionFailure(page, 'full-op-diagnostics', 500, { error: 'boom' });
    await gotoAndSettle(page, DIAGNOSTICS_PATH);
    const run = await openDiagnosticsTab(page);
    await run.click();
    // O painel não escreve resultado: o erro precisa aparecer como feedback.
    await expect(page.locator(Sel.app.errorBanner).first()).toBeVisible({ timeout: 10_000 });
  });

  test('connections-hub: MCP 401 marca conexão como erro com feedback visível', async ({ page }) => {
    await mockAuthenticatedSession(page, { role: 'dev' });
    await mockEdgeFunctionFailure(page, 'connection-tester', 401, { error: 'auth' });
    await gotoAndSettle(page, '/admin/conexoes');
    await expect(page.locator(Sel.app.errorBanner).first()).toBeVisible({ timeout: 10_000 });
  });

  test('todas edge functions 503: admin não fica em loop infinito de loading', async ({ page }) => {
    await mockAuthenticatedSession(page, { role: 'dev' });
    await mockAllEdgeFunctions5xx(page);
    await gotoAndSettle(page, '/admin/conexoes');
    await expect(page.locator(Sel.app.errorBanner).or(page.locator(Sel.app.toast))).toBeVisible({
      timeout: 10_000,
    });
  });

  // Revogacao de chave MCP: quando a chave e revogada no servidor, a lista
  // de conexoes precisa refletir o novo estado sem recarregar a pagina.
  test('MCP keys: revogação automática refletida na UI sem F5', async ({ page }) => {
    await mockAuthenticatedSession(page, { role: 'dev' });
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
    await expect.poll(() => listagens, { timeout: 10_000 }).toBeGreaterThan(antes);
    await expect(page.locator(Sel.app.errorBanner).first()).toBeVisible();
  });
});
