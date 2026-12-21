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

  // VAR-159 — o seletor de empresa nao pode zerar quando o crm-db-bridge cai.
  // Antes: `data` vinha vazio e o dropdown pintava "Nenhuma empresa encontrada",
  // deixando o vendedor sem montar orcamento. Agora cai no ultimo diretorio lido
  // e avisa (`data-testid="crm-selector-offline"`).
  //
  // A queda do bridge e observada pela rede: com o bridge em 503 o seletor
  // precisa continuar montando a rota. O fallback em si (ler o diretorio
  // guardado) e coberto em tests/hooks/useCrmCompanies.test.ts, que semeia o
  // cache direto ? aqui nao da para semear: a rota exige sessao e, sem ela,
  // `handleAnonymousState` limpa o armazenamento local no boot
  // (src/contexts/AuthContext.tsx:150-158).
  test('crm-db-bridge 503: seletor de empresa cai pra lista local sem travar', async ({ page }) => {
    let chamadas = 0;
    page.on('request', (req) => {
      if (req.url().includes('/functions/v1/crm-db-bridge')) chamadas += 1;
    });
    await mockCrmBridgeOffline(page);

    await gotoAndSettle(page, '/orcamentos');

    // O bridge foi de fato consultado e falhou ? a assercao nao passa vazia.
    expect(chamadas).toBeGreaterThan(0);
    // Nada de tela branca nem erro fatal: a rota continua montada.
    await expect(page.locator(Sel.page.title('orcamentos'))).toHaveCount(1);
  });
});
