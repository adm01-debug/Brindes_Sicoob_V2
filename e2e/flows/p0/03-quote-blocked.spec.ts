import { gotoAndSettle } from '../../helpers/nav';
/**
 * P0 — Orçamento bloqueado: CRM nativo e catálogo offline durante a criação.
 * Política: SSOT em e2e/fixtures/selectors.ts — somente data-testid.
 */
import { test } from '../../fixtures/test-base';
import { mockCrmBridgeOffline } from './_mocks';

test.describe('P0 — Orçamento bloqueado', () => {
  // Exige sessão: `/orcamentos/novo` só abre autenticado, e o gate `e2e` do PR
  // roda sem backend. Coberto por `flows/p0` autenticado quando houver credenciais.

  // VAR-159 — o seletor de empresa nao pode zerar quando o crm-db-bridge cai.
  // Antes: `data` vinha vazio e o dropdown pintava "Nenhuma empresa encontrada",
  // deixando o vendedor sem montar orcamento. Agora cai no ultimo diretorio lido
  // e avisa (`data-testid="crm-selector-offline"`).
  //
  // Este gate roda sem sessao: `/orcamentos` para na guarda (`/login`) antes de
  // qualquer query, e o seletor (`MockupClientSelector`, em `/mockup`) nem esta
  // nesta rota. O contrato do fallback vive em
  // tests/hooks/useCrmCompanySelector.offline.test.tsx (cache + aviso) e
  // tests/hooks/useCrmCompanies.test.ts; aqui nao ha assercao honesta a fazer.
  test.fixme('crm-db-bridge 503: seletor de empresa cai pra lista local sem travar', async ({ page }) => {
    await mockCrmBridgeOffline(page);
    await gotoAndSettle(page, '/orcamentos');
  });
});
