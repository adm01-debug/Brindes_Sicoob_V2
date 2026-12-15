import { test, expect } from '@playwright/test';
import { gotoAndSettle, settleAfterAction } from '../../helpers/nav';
import { buildPublicTokenSuite } from '../_factories';
import { mockEdgeFn } from '../_shared';

buildPublicTokenSuite({
  name: '/approve/:token (aprovação pública de orçamento)',
  buildPath: (t) => `/approve/${t}`,
  edgeFnName: 'quote-approval',
  successBody: {
    quote: { id: 'q-1', quote_number: 'Q-001', items: [] },
    approval: { status: 'pending', response: null, responded_at: null },
    seller: null,
  },
  successCopy: /Q-001/,
  notFoundCopy: /proposta não encontrada|inválido|expirado/i,
  mockLoad: async (page, scenario) => {
    if (['notFound', 'expired', 'invalidPayload'].includes(scenario)) {
      await mockEdgeFn(page, 'quote-approval', 200, { quote: null });
      return;
    }
    if (scenario === 'timeout') {
      await mockEdgeFn(page, 'quote-approval', 504, {}, { delayMs: 6000 });
      return;
    }
    if (scenario === 'serviceUnavailable') {
      await mockEdgeFn(page, 'quote-approval', 503, { error: 'Serviço indisponível' });
      return;
    }
    await mockEdgeFn(page, 'quote-approval', 200, {
      quote: { id: 'q-1', quote_number: 'Q-001', items: [] },
      approval: { status: 'pending', response: null, responded_at: null },
      seller: null,
    });
  },
});

/**
 * VAR-160: o cenario "token publico invalido nao expoe outros orcamentos" foi
 * apagado do spec sem substituto. O contrato e do servidor
 * (get_public_quote_approval devolve NULL quando o token nao casa com
 * quote_id + seller_id) e a borda apenas repassa `{ quote: null }`; aqui a
 * borda e simulada fielmente para provar que a pagina, nesse caso, nao
 * renderiza nenhum dado comercial de outro orcamento.
 */
test.describe('VAR-160 - token público inválido não expõe outros orçamentos', () => {
  const STRANGER = {
    quote_number: 'ORC-2029-999',
    client_name: 'Cliente de outra cooperativa',
    total: 987654.32,
    items: [{ name: 'Brinde de outro orçamento', quantity: 9999, unit_price: 98.76 }],
  };

  test('recusa renderizar número, cliente, total ou itens de orçamento alheio', async ({ page }) => {
    await page.route(/\/functions\/v1\/quote-approval(\?|$)/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ quote: null, approval: null, seller: null }),
      });
    });

    await gotoAndSettle(page, '/proposta/token-invalido-var160');
    await settleAfterAction(page, { timeout: 3000 });

    await expect(page.getByText(STRANGER.quote_number)).toHaveCount(0);
    await expect(page.getByText(STRANGER.client_name)).toHaveCount(0);
    await expect(page.getByText('987.654,32')).toHaveCount(0);
    await expect(page.getByText('987654.32')).toHaveCount(0);

    const bodyText = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
    expect(bodyText).not.toContain(STRANGER.quote_number);
    expect(bodyText).not.toContain(STRANGER.client_name);
    expect(bodyText).not.toContain('Brinde de outro orçamento');

    await expect(
      page.getByText(/proposta não encontrada|inválido|expirado|indisponível/i).first(),
    ).toBeVisible({ timeout: 8000 });
  });
});
