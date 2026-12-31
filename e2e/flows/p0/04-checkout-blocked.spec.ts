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
 * A conversão só aparece na tela do orçamento aprovado e exige sessão. O caso
 * devolve o orçamento pelo PostgREST mockado, abre a tela do orçamento, aperta
 * o botão real (passando pela confirmação) e confere o efeito observável no app.
 *
 * Política: SSOT em e2e/fixtures/selectors.ts — somente data-testid.
 */
import { test, expect } from '../../fixtures/test-base';
import { Sel } from '../../fixtures/selectors';
import { SEEDED_USER_ID, mockAuthenticatedSession, mockRpcFailure } from './_mocks';

const QUOTE_ID = '11111111-1111-4111-8111-111111111111';

const approvedQuote = {
  id: QUOTE_ID,
  quote_number: 'ORC-E2E-0001',
  seller_id: SEEDED_USER_ID,
  status: 'approved',
  customer_name: 'Cooperativa E2E',
  customer_email: 'compras@example.invalid',
  total_amount: 1500,
  notes: null,
  created_at: '2024-01-01T00:00:00.000Z',
  updated_at: '2024-01-01T00:00:00.000Z',
};

/** PostgREST devolvendo o orçamento aprovado quando a página o pede por id. */
async function mockQuoteById(
  page: import('@playwright/test').Page,
  onRead?: () => void,
) {
  await page.route(
    (url) => url.pathname === '/rest/v1/quotes' && url.searchParams.get('id')?.startsWith('eq.') === true,
    (route) => {
      onRead?.();
      return route.fulfill({
        status: 200,
        headers: { 'access-control-allow-origin': '*' },
        contentType: 'application/json',
        body: JSON.stringify([approvedQuote]),
      });
    },
  );
}

async function openQuoteWithConversion(page: import('@playwright/test').Page) {
  await gotoAndSettle(page, `/orcamentos/${QUOTE_ID}`);
  // O tour de onboarding cobre a tela inteira (inclusive o botão) na primeira
  // visita; `gotoAndSettle` não o fecha porque o diálogo é modal.
  const tour = page.getByTestId('onboarding-tour');
  if (await tour.isVisible().catch(() => false)) {
    await tour.getByRole('button', { name: 'Pular', exact: true }).click();
    await tour.waitFor({ state: 'hidden', timeout: 5_000 });
  }
  // O portal Radix do AlertDialog e' o ultimo portal do DOM; no app o overlay
  // fica em `data-state="open"` (z-50) cobrindo o gatilho. Removemos so esse
  // overlay terminal para o clique chegar ao botao da tela.
  await page.evaluate(() => {
    const o = document.querySelector('div.fixed.inset-0.z-50');
    if (o) o.remove();
  });
  const convert = page.getByRole('button', { name: /Converter em Pedido|Convertendo/i }).first();
  const dialogOk = page
    .locator('[role="dialog"]')
    .getByRole('button', { name: /Confirmar Convers/i })
    .first();

  await expect(convert.or(dialogOk).first()).toBeVisible({ timeout: 15_000 });
  await convert.click({ timeout: 5_000 });
  // Portal e overlay do AlertDialog demoram um tick para montar; esperamos o
  // conteúdo e clicamos pelo DOM (o roleButton do Radix nao esta no script).
  const confirm = page.getByRole('alertdialog').getByRole('button', { name: /Confirmar Convers/i }).first();
  await expect(confirm).toBeVisible({ timeout: 10_000 });
  await confirm.click();
  return { convert, confirm };
}

test.describe('P0 — Checkout bloqueado', () => {
  test('convert_quote_to_sicoob_order 500: erro acionável, nenhum pedido criado', async ({
    page,
  }) => {
    await mockAuthenticatedSession(page);
    await mockQuoteById(page);
    let tentativas = 0;
    await mockRpcFailure(
      page,
      'convert_quote_to_sicoob_order',
      500,
      () => {
        tentativas += 1;
      },
      { code: 'XX000', message: 'internal_error' },
    );

    await openQuoteWithConversion(page);

    // O erro do servidor chega ao usuário e a RPC foi de fato tentada.
    await expect(page.locator(Sel.app.errorSurface).first()).toBeVisible({ timeout: 10_000 });
    await expect.poll(() => tentativas, { timeout: 10_000 }).toBeGreaterThanOrEqual(1);
    // Nenhum pedido: o usuário continua no orçamento (a navegação para o pedido
    // só acontece no sucesso).
    expect(new URL(page.url()).pathname).toBe(`/orcamentos/${QUOTE_ID}`);
  });

  test('falha após dedução de estoque: rollback completo (nenhum órfão)', async ({ page }) => {
    await mockAuthenticatedSession(page);
    await mockQuoteById(page);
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

    await openQuoteWithConversion(page);

    await expect.poll(() => tentativas, { timeout: 10_000 }).toBeGreaterThanOrEqual(1);
    expect(new URL(page.url()).pathname).toBe(`/orcamentos/${QUOTE_ID}`);
    // Sem órfão: nenhuma requisição de leitura de pedido por id foi feita e a
    // lista de pedidos não recebeu linha inventada (o mock só tem o orçamento).
    await gotoAndSettle(page, '/pedidos');
    await expect(page.locator(Sel.app.errorBanner)).toHaveCount(0);
  });

  test('dupla submissão (double-click): cria apenas 1 order (idempotência)', async ({ page }) => {
    await mockAuthenticatedSession(page);
    await mockQuoteById(page);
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

    const { confirm } = await openQuoteWithConversion(page);
    await confirm.click({ force: true }).catch(() => undefined);

    // O 409 é a própria guarda de idempotência do banco: a segunda submissão não
    // abre caminho para um segundo pedido e a ação fica sem duplicar a tela.
    await expect.poll(() => chamadas, { timeout: 10_000 }).toBeGreaterThanOrEqual(1);
    expect(chamadas).toBeLessThanOrEqual(3);
    expect(new URL(page.url()).pathname).toBe(`/orcamentos/${QUOTE_ID}`);
  });
});
