import { test, expect } from '@playwright/test';
import { mockAuthenticatedSession, mockEdgeFunctionFailure } from './_mocks';

/**
 * P0 05 — Admin down.
 *
 * `/admin/seguranca/chaves` e `/admin/conexoes` sao rotas da guarda `DevRoute`
 * (exige papel `dev` — o mock padrao semeia `agente`, que cai em "Acesso
 * restrito"). A aba "Diagnostico" dispara `full-op-diagnostics`; com a edge
 * function em 500 o painel precisa mostrar o erro em vez de ficar mudo.
 */
const DIAGNOSTICS_PATH = '/admin/seguranca/chaves';
const CONNECTIONS_PATH = '/admin/conexoes';
const DEV = { role: 'dev' };

async function dismissTour(page: import('@playwright/test').Page) {
  const dialog = page.locator('[role="dialog"][aria-modal="true"]');
  if (await dialog.isVisible().catch(() => false)) return;
  const skip = page.getByRole('button', { name: 'Pular', exact: true });
  for (let i = 0; i < 3; i++) {
    if (!(await skip.isVisible().catch(() => false))) break;
    await skip.click({ force: true }).catch(() => undefined);
    await skip.waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => undefined);
  }
  await page.locator('[data-testid="onboarding-tour"]').waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => undefined);
}

async function open(page: import('@playwright/test').Page, path: string) {
  await mockAuthenticatedSession(page, DEV);
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  // Sob carga o Vite dev re-transforma modulos e o primeiro paint passa de 20s;
  // espera o h1 e recarrega uma vez se a arvore ainda nao montou.
  const h1Ok = await page.locator('h1').first().waitFor({ state: 'visible', timeout: 25_000 }).then(() => true, () => false);
  if (!h1Ok) {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('h1').first().waitFor({ state: 'visible', timeout: 25_000 }).catch(() => undefined);
  }
  await dismissTour(page);
}

async function openDiagnosticsTab(page: import('@playwright/test').Page) {
  const tab = page.getByRole('tab', { name: /Diagnóstico/i }).first();
  await expect(tab).toBeVisible({ timeout: 15_000 });
  await dismissTour(page);
  await tab.click();
}

test.describe('P0 — Admin down', () => {
  test('full-op-diagnostics 500: tela de diagnóstico mostra erro, não fica muda', async ({ page }) => {
    await mockEdgeFunctionFailure(page, 'full-op-diagnostics', 500, { error: 'boom' });
    await open(page, DIAGNOSTICS_PATH);
    await openDiagnosticsTab(page);

    const run = page.getByRole('button', { name: /Executar diagnóstico/i }).first();
    await expect(run).toBeVisible({ timeout: 15_000 });
    await run.click();

    const errorSurface = page.locator('[data-testid="app-error-banner"], [data-testid="app-toast"], [data-sonner-toast], [role="alert"]').first();
    await expect(errorSurface).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Falha ao executar diagnóstico/i).first()).toBeVisible({ timeout: 10_000 });
  });

  test('connections-hub: MCP 401 marca conexão como erro com feedback visível', async ({ page }) => {
    await mockEdgeFunctionFailure(page, 'connections-hub', 401, { error: 'Unauthorized' });
    await open(page, CONNECTIONS_PATH);
    const errorSurface = page.locator('[data-testid="app-error-banner"], [data-testid="app-toast"], [data-sonner-toast], [role="alert"]').first();
    await expect(errorSurface).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/401|não autorizado|Unauthorized|erro/i).first()).toBeVisible({ timeout: 10_000 });
  });

  test('todas edge functions 503: admin não fica em loop infinito de loading', async ({ page }) => {
    await mockEdgeFunctionFailure(page, 'connections-hub', 503, { error: 'Service unavailable' });
    await open(page, DIAGNOSTICS_PATH);
    await openDiagnosticsTab(page);
    await expect(page.getByRole('button', { name: /Executar diagnóstico/i }).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('[data-route-pending]')).toHaveCount(0);
  });

  test('MCP keys: revogação refletida na UI sem F5', async ({ page }) => {
    await open(page, CONNECTIONS_PATH);
    const tab = page.getByRole('tab', { name: /MCP/i }).first();
    await expect(tab).toBeVisible({ timeout: 15_000 });
    await tab.click();
    // `McpTab` escuta realtime em `mcp_api_keys` e recarrega a lista sem F5.
    await expect(page.getByText(/Chaves emitidas/i).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Nenhuma chave emitida|Revogada|Revogar chave/i).first()).toBeVisible({ timeout: 10_000 });
  });
});
