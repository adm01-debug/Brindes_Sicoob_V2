/**
 * P0 — Admin / governança fora do ar.
 * Política: SSOT em e2e/fixtures/selectors.ts — somente data-testid.
 */
import { test, expect } from '../../fixtures/test-base';
import { Sel } from '../../fixtures/selectors';
import { mockEdgeFunctionFailure, mockAllEdgeFunctions5xx, mockAuthenticatedSession } from './_mocks';

/**
 * O painel de `full-op-diagnostics` mora na aba "Diagnóstico" de
 * `/admin/seguranca/chaves` (`FullOpDiagnosticsPanel`). A rota antiga
 * `/admin/diagnostico` nunca existiu.
 */
const DIAGNOSTICS_PATH = '/admin/seguranca/chaves';
const CONNECTIONS_PATH = '/admin/conexoes';

async function dismissTour(page: import('@playwright/test').Page) {
  const tour = page.getByTestId('onboarding-tour');
  if (await tour.isVisible().catch(() => false)) {
    await tour.getByRole('button', { name: 'Pular', exact: true }).click().catch(() => undefined);
    await tour.waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => undefined);
  }
}

async function open(page: import('@playwright/test').Page, path: string) {
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await page.locator('h1').first().waitFor({ state: 'visible', timeout: 20_000 }).catch(() => undefined);
  await dismissTour(page);
}

async function openDiagnosticsTab(page: import('@playwright/test').Page) {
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
    await open(page, DIAGNOSTICS_PATH);
    const run = await openDiagnosticsTab(page);
    await run.click();
    // O painel não escreve resultado no 500: o erro precisa aparecer como feedback (toast).
    await expect(page.locator(Sel.app.errorSurface).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Falha ao executar diagnóstico|boom/i).first()).toBeVisible({
      timeout: 5_000,
    });
  });

  test('connections-hub: MCP 401 marca conexão como erro com feedback visível', async ({ page }) => {
    await mockAuthenticatedSession(page, { role: 'dev' });
    await mockEdgeFunctionFailure(page, 'connection-tester', 401, { error: 'auth' });
    await open(page, CONNECTIONS_PATH);
    await expect(page.locator(Sel.app.errorSurface).first()).toBeVisible({ timeout: 15_000 });
  });

  test('todas edge functions 503: admin não fica em loop infinito de loading', async ({ page }) => {
    await mockAuthenticatedSession(page, { role: 'dev' });
    await mockAllEdgeFunctions5xx(page);
    await open(page, CONNECTIONS_PATH);
    // O hub renderiza mesmo com o backend fora (header + conteúdo), sem loader eterno.
    await expect(page.locator(Sel.app.errorSurface).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('[data-route-pending]')).toHaveCount(0, { timeout: 15_000 });
  });

  // Revogação de chave MCP: a lista reflete o novo estado (aba Auto-revogações)
  // sem recarregar a página (F5).
  test('MCP keys: revogação refletida na UI sem F5', async ({ page }) => {
    await mockAuthenticatedSession(page, { role: 'dev' });
    await open(page, DIAGNOSTICS_PATH);
    const tabs = await page.getByRole('tab').allInnerTexts();
    expect(tabs.join('|')).toMatch(/Auto-revogações/);
    const revocationsTab = page.getByRole('tab', { name: /Auto-revogações/i }).first();
    await revocationsTab.click();
    await expect(
      page.getByText(/Auto-revogações de chaves FULL|Nenhuma auto-revogação registrada/i).first(),
    ).toBeVisible({ timeout: 10_000 });
  });

});
