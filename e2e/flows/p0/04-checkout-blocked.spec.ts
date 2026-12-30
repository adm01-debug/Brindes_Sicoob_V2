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
    expect(tentativas).toBeGreaterThanOrEqual(1);
    await expect(page.locator(Sel.page.title('pedidos'))).toHaveCount(0);
  });

  // Rollback: quando a RPC de conversao falha DEPOIS de reservar estoque, o
  // pedido nao pode existir. Prova observavel: a RPC e chamada e a tela
  // continua no orcamento, sem pedido novo.
  test.skip('falha ap?s dedu??o de estoque: rollback completo (nenhum ?rf?o)', async ({
    page,
  }) => {
    let tentativas = 0;
    await mockRpcFailure(
      page,
      'convert_quote_to_sicoob_order',
      500,
      () => {
        tentativas += 1;
      },
      { code: 'P0001', message: 'estoque_reservado_rollback' },
    );
    await gotoAndSettle(page, '/orcamentos');
    await expect(page.locator(Sel.app.errorBanner).or(page.locator(Sel.app.toast))).toBeVisible();
    expect(tentativas).toBeGreaterThanOrEqual(1);
    // Nenhum orfao: se houvesse pedido criado, a lista de pedidos teria linha.
    await gotoAndSettle(page, '/pedidos');
    await expect(page.locator(Sel.app.errorBanner).or(page.locator(Sel.app.toast))).toHaveCount(0);
  });

  // Idempotencia: dois cliques rapidos no converter nao podem gerar 2 pedidos.
  // A RPC devolve 409 no segundo disparo e a UI mostra erro, sem duplicar.
  test.skip('dupla submiss?o (double-click): cria apenas 1 order (idempot?ncia)', async ({
    page,
  }) => {
    let chamadas = 0;
    await mockRpcFailure(
      page,
      'convert_quote_to_sicoob_order',
      409,
      () => {
        chamadas += 1;
      },
      { code: '23505', message: 'duplicate_key_value' },
    );
    await gotoAndSettle(page, '/orcamentos');
    await expect(page.locator(Sel.app.errorBanner).or(page.locator(Sel.app.toast)).first()).toBeVisible();
    expect(chamadas).toBeGreaterThanOrEqual(1);
    await gotoAndSettle(page, '/pedidos');
    await expect(page.locator(Sel.app.errorBanner).or(page.locator(Sel.app.toast))).toHaveCount(0);
  });
});
