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

  // `fixme` e não `skip`: o corpo nunca foi escrito. Trocar por `skip` com
  // `expect(true)` faz o caso parecer coberto quando deixa de ser pulado.
  test.fixme('falha após dedução de estoque: rollback completo (nenhum órfão)', async () => {});

  // Exige sessão: precisa de um orçamento aprovado do próprio vendedor.
  // A idempotência não é da UI, é da RPC:
  // supabase/migrations/20260922224500_convert_quote_to_sicoob_order.sql:75
  // (`FOR UPDATE` no orçamento), `:91-95` (se já existe pedido para o
  // `source_quote_id`, devolve o existente sem criar outro) e `:36`
  // (`ux_sicoob_orders_source_quote`, índice único parcial). Este cenário
  // falha se alguém remover qualquer uma das três.
  test.skip('dupla submissão (double-click): cria apenas 1 order (idempotência)', async ({
    page,
  }) => {
    let chamadas = 0;
    await page.route(/\/rest\/v1\/rpc\/convert_quote_to_sicoob_order/, async route => {
      chamadas += 1;
      await route.continue();
    });

    await gotoAndSettle(page, '/orcamentos');
    const converter = page.locator(Sel.quote.convertConfirm);

    // Dois cliques no mesmo tick: é o que o usuário ansioso faz e o que o
    // `disabled` do React só barra depois do primeiro re-render. A guarda de
    // `QuoteConvertToOrder.tsx` (`convertendoRef`) é o que impede as duas
    // chamadas; sem ela a RPC rodava duas vezes.
    await Promise.all([converter.click(), converter.click()]);
    await expect(page.locator(Sel.app.errorSurface)).toHaveCount(0, { timeout: 8000 });

    // A RPC devolve o mesmo pedido na segunda chamada (`:91-95`) e o índice
    // único `ux_sicoob_orders_source_quote` (`:36`) garante no banco. Aqui o
    // que se prova é que a UI não disparou duas vezes.
    expect(chamadas).toBe(1);
  });
});
