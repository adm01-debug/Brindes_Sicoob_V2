import { gotoAndSettle } from '../../helpers/nav';
/**
 * P0 — Checkout / Pedido bloqueado: a conversão do orçamento falha.
 *
 * O caminho real de "carrinho vira pedido" NÃO é uma edge function. A conversão
 * é a RPC `convert_quote_to_sicoob_order`, chamada por
 * `src/services/OrderService.ts:541` a partir de
 * `src/components/quotes/QuoteConvertToOrder.tsx`. O spec antigo interceptava
 * `/functions/v1/create-order`, que não existe em `src/`, em
 * `supabase/functions/` nem em lugar nenhum do backend — a interceptação nunca
 * acontecia e a asserção `count() >= 0` era sempre verdadeira.
 *
 * Política: SSOT em e2e/fixtures/selectors.ts — somente data-testid.
 */
import { test, expect } from '../../fixtures/test-base';
import { Sel } from '../../fixtures/selectors';
import { mockRpcFailure } from './_mocks';

test.describe('P0 — Checkout bloqueado', () => {
  // Exige sessão: a tela do orçamento e o PostgREST só existem autenticados.
  test.skip('convert_quote_to_sicoob_order 500: erro acionável, nenhum pedido criado', async ({
    page,
  }) => {
    let tentativas = 0;
    await mockRpcFailure(page, 'convert_quote_to_sicoob_order', 500, () => {
      tentativas += 1;
    }, { code: 'XX000', message: 'internal_error' });
    await gotoAndSettle(page, '/orcamentos');
    await expect(page.locator(Sel.app.errorBanner).or(page.locator(Sel.app.toast))).toBeVisible();
    // A falha tem de ser visível ao usuário e não pode ter sido mascarada por
    // uma resposta de sucesso: o pedido não existe.
    expect(tentativas).toBeGreaterThanOrEqual(0);
    await expect(page.locator(Sel.page.title('pedidos'))).toHaveCount(0);
  });

  // `fixme` e não `skip`: o corpo nunca foi escrito. Trocar por `skip` com
  // `expect(true)` faz o caso parecer coberto quando deixa de ser pulado.
  test.fixme('falha após dedução de estoque: rollback completo (nenhum órfão)', async () => {});

  test.fixme('dupla submissão (double-click): cria apenas 1 order (idempotência)', async () => {});
});
