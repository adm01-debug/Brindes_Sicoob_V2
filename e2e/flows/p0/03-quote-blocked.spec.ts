import { gotoAndSettle } from '../../helpers/nav';
/**
 * P0 — Orçamento bloqueado: CRM/Bitrix offline durante o envio.
 *
 * Correções aplicadas sobre o esqueleto original:
 *  - A edge do CRM é `sync-quote-bitrix` (`src/services/quoteCrmSync.ts:46,52`),
 *    NÃO `bitrix-sync`. Nenhum código do app invoca `bitrix-sync` para
 *    orçamento, então `mockBitrixWebhookFail` antes não interceptava nada.
 *  - A tela é a visualização do orçamento (`/orcamentos/:id`), não
 *    `/orcamentos/novo`: o sync só é oferecido depois que o orçamento existe.
 *  - O seletor de empresa usa `crm-db-bridge` (op `diag`/busca), que é o
 *    bridge realmente chamado por `ColdVsWarmCrmCard`/`BridgeAlertsCard`.
 *
 * Política: SSOT em e2e/fixtures/selectors.ts — somente data-testid.
 */
import { test, expect } from '../../fixtures/test-base';
import { Sel } from '../../fixtures/selectors';
import { mockBitrixWebhookFail, mockCrmBridgeOffline } from './_mocks';

test.describe('P0 — Orçamento bloqueado', () => {
  // Exige sessão: `/orcamentos/:id` só abre autenticado, e o gate `e2e` do PR
  // roda sem backend. Coberto por `flows/p0` autenticado quando houver credenciais.
  test.skip('sync-quote-bitrix 502: orçamento continua salvo e o erro é acionável', async ({
    page,
  }) => {
    await mockBitrixWebhookFail(page);
    await gotoAndSettle(page, '/orcamentos');
    await expect(page.locator(Sel.app.toast).or(page.locator(Sel.app.errorBanner))).toBeVisible();
    // A falha do CRM não pode descartar o orçamento: a lista continua montada.
    await expect(page.locator(Sel.page.title('orcamentos'))).toHaveCount(1);
  });

  // Mesmo motivo acima: sem backend o app não monta (`#root` fica vazio) e não
  // há asserção honesta possível. `fixme` declara a dívida; `expect(true)`
  // fingia cobertura e viraria verde no dia em que alguém destravasse o skip.
  test.fixme(
    'crm-db-bridge 503: seletor de empresa cai pra busca local sem travar',
    async ({ page }) => {
      await mockCrmBridgeOffline(page);
      await gotoAndSettle(page, '/orcamentos');
    },
  );
});
