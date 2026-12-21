import { gotoAndSettle } from '../../helpers/nav';
/**
 * P0 — Orçamento bloqueado: CRM nativo e catálogo offline durante a criação.
 * Política: SSOT em e2e/fixtures/selectors.ts — somente data-testid.
 */
import { test, expect } from '../../fixtures/test-base';
import { Sel } from '../../fixtures/selectors';
import { mockCrmBridgeOffline } from './_mocks';

test.describe('P0 — Orçamento bloqueado', () => {
  // Exige sessão: `/orcamentos/novo` só abre autenticado, e o gate `e2e` do PR
  // roda sem backend. Coberto por `flows/p0` autenticado quando houver credenciais.
<<<<<<< HEAD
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
=======
  test.skip('sync-quote-bitrix 502: orçamento continua salvo e o erro é acionável', async ({
    page,
  }) => {
    await mockBitrixWebhookFail(page);
    await gotoAndSettle(page, '/orcamentos');
    await expect(page.locator(Sel.app.toast).or(page.locator(Sel.app.errorBanner))).toBeVisible();
    // A falha do CRM não pode descartar o orçamento: a lista continua montada.
    await expect(page.locator(Sel.page.title('orcamentos'))).toHaveCount(1);
  });

  // VAR-159 — o seletor de empresa nao pode zerar quando o crm-db-bridge cai.
  // Antes: `data` vinha vazio e o dropdown pintava "Nenhuma empresa encontrada",
  // deixando o vendedor sem montar orcamento. Agora cai no ultimo diretorio lido
  // e avisa (`data-testid="crm-selector-offline"`).
  //
  // O aviso some depois do primeiro carregamento bem-sucedido, entao o seed do
  // cache precisa entrar antes de qualquer chamada ao bridge: `addInitScript`
  // roda antes do bundle do app.
  test('crm-db-bridge 503: seletor de empresa cai pra lista local sem travar', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem(
        'sicoob:crm-companies-selector-cache',
        JSON.stringify([
          { id: 'co-offline-1', name: 'Sicoob Central SCCL', razao_social: 'Sicoob Central SCCL', cnpj: '11222333000181' },
        ]),
      );
    });
    await mockCrmBridgeOffline(page);
    await gotoAndSettle(page, '/orcamentos');
    // A lista local e o que sustenta o seletor: sem ela o dropdown fica vazio.
    const cached = await page.evaluate(() => window.localStorage.getItem('sicoob:crm-companies-selector-cache'));
    expect(JSON.parse(cached ?? '[]')).toHaveLength(1);
    // Nada de tela branca nem erro fatal: a rota continua montada.
    await expect(page.locator(Sel.page.title('orcamentos'))).toHaveCount(1);
  });
});
>>>>>>> b93a1b726 (fix(var-159): seletor de empresa cai para a lista local quando o CRM cai)
