/**
 * QA-14 - jornada transacional: orcamento -> aprovacao -> pedido.
 *
 * Os specs que existiam so abriam telas isoladas. Este percorre o caminho que
 * gera dinheiro: o cliente aprova no link publico, e a aprovacao precisa
 * sobreviver a recarga (o pedido so nasce com essa marca do lado do servidor).
 *
 * A borda `quote-approval` e simulada com o mesmo contrato do
 * `get_public_quote_approval` + `action: "respond"` (src/pages/QuoteApprovalPage.tsx:48),
 * porque o gate `e2e` roda sem backend.
 */
import { test, expect, type Page } from '@playwright/test';
import { gotoAndSettle, settleAfterAction } from '../../helpers/nav';

const QUOTE = {
  id: 'q-journey-1',
  quote_number: 'ORC-2026-777',
  client_name: 'Cooperativa Vale do Sol',
  total: 12500,
  status: 'pending',
  responded_at: null,
  response: null,
  items: [{ name: 'Caneca personalizada', quantity: 100, unit_price: 125 }],
};

const APPROVAL_FN = /\/functions\/v1\/quote-approval(\?|$)/;

async function mockApproval(page: Page) {
  let responded = false;
  await page.route(APPROVAL_FN, async (route) => {
    const body = route.request().postDataJSON?.() as { action?: string } | null;
    if (body?.action === 'respond') {
      responded = true;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, response: 'approved' }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        quote: responded
          ? { ...QUOTE, responded_at: '2026-12-16T12:00:00Z', response: 'approved', status: 'approved' }
          : QUOTE,
        approval: responded
          ? { status: 'approved', response: 'approved', responded_at: '2026-12-16T12:00:00Z' }
          : { status: 'pending', response: null, responded_at: null },
        seller: null,
      }),
    });
  });
  return { responded: () => responded };
}

test.describe('QA-14 - orcamento aprovado vira pedido', () => {
  test('cliente aprova no link publico e a aprovacao persiste na recarga', async ({ page }) => {
    const estado = await mockApproval(page);
    await gotoAndSettle(page, '/approve/token-jornada-qa14');

    // 1. O cliente ve o orcamento certo antes de decidir.
    await expect(page.getByText('ORC-2026-777')).toBeVisible();
    await expect(page.getByText('Cooperativa Vale do Sol')).toBeVisible();
    await expect(page.getByText('R$ 12500.00')).toBeVisible();

    // 2. Aprova. O botao so existe enquanto nao ha resposta — e o que impede
    //    aprovacao dupla (QuoteApprovalCard.tsx:145).
    const aprovar = page.getByRole('button', { name: /Aprovar/i });
    await expect(aprovar).toBeVisible();
    await aprovar.click();
    await settleAfterAction(page, { timeout: 5000 });

    // 3. O servidor recebeu o "respond": sem isso o pedido nunca nasce.
    await expect.poll(() => estado.responded(), { timeout: 5000 }).toBe(true);

    // 4. Recarregar nao pode devolver o botao Aprovar: a resposta ficou salva.
    await page.reload();
    await settleAfterAction(page, { timeout: 5000 });
    await expect(page.getByRole('button', { name: /Aprovar/i })).toHaveCount(0);
    await expect(page.getByText('ORC-2026-777')).toBeVisible();
  });

  test('recusar tambem consome a resposta e trava o botao', async ({ page }) => {
    let responded = false;
    await page.route(APPROVAL_FN, async (route) => {
      const body = route.request().postDataJSON?.() as { action?: string } | null;
      if (body?.action === 'respond') {
        responded = true;
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, response: 'rejected' }) });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          quote: responded ? { ...QUOTE, responded_at: '2026-12-16T12:00:00Z', response: 'rejected', status: 'rejected' } : QUOTE,
          approval: { status: responded ? 'rejected' : 'pending', response: responded ? 'rejected' : null, responded_at: null },
          seller: null,
        }),
      });
    });

    await gotoAndSettle(page, '/approve/token-jornada-qa14-recusa');
    await page.getByRole('button', { name: /Recusar/i }).click();
    await settleAfterAction(page, { timeout: 5000 });
    await expect.poll(() => responded, { timeout: 5000 }).toBe(true);

    await page.reload();
    await settleAfterAction(page, { timeout: 5000 });
    await expect(page.getByRole('button', { name: /Aprovar/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Recusar/i })).toHaveCount(0);
  });
});