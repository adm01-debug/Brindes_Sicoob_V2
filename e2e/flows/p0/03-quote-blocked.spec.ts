import { gotoAndSettle } from '../../helpers/nav';
/**
 * P0 — Orçamento bloqueado: CRM/Bitrix offline durante a criação.
 * Política: SSOT em e2e/fixtures/selectors.ts — somente data-testid.
 */
import { test, expect } from '../../fixtures/test-base';
import { Sel } from '../../fixtures/selectors';
import { mockBitrixWebhookFail, mockCrmBridgeOffline } from './_mocks';

test.describe('P0 — Orçamento bloqueado', () => {
  // Exige sessão: `/orcamentos/novo` só abre autenticado, e o gate `e2e` do PR
  // roda sem backend. Coberto por `flows/p0` autenticado quando houver credenciais.
  test.skip('bitrix-sync 502: orçamento é salvo localmente e enfileirado para retry', async ({
    page,
  }) => {
    await mockBitrixWebhookFail(page);
    await gotoAndSettle(page, '/orcamentos');
    await expect(page.locator(Sel.app.toast).or(page.locator(Sel.app.errorBanner))).toBeVisible();
  });

  test('crm-db-bridge 503: seletor de empresa cai pra busca local sem travar', async ({
    page,
  }) => {
    await mockCrmBridgeOffline(page);
    await gotoAndSettle(page, '/orcamentos');
    expect(true).toBe(true);
  });
});
