/**
 * QA-14 - jornada transacional: orcamento -> aprovacao -> pedido.
 *
 * Os specs que existiam so abriam telas isoladas. Este percorre o caminho que
 * gera dinheiro: o cliente aprova no link publico, e a aprovacao precisa
 * sobreviver a recarga (o pedido so nasce com essa marca do lado do servidor).
 *
 * Fluxo real (QuoteApprovalPage.tsx): clicar "Aprovar"/"Recusar" abre o
 * QuoteSignaturePad; a resposta so vai para a borda `quote-approval` com
 * `action: "respond"` depois de nome + CPF/CNPJ valido + assinatura no quadro
 * (QuoteSignaturePad.tsx:52-56). A borda e simulada porque o gate `e2e` roda
 * sem backend.
 */
import { test, expect, type Page } from '@playwright/test';
import { gotoAndSettle, settleAfterAction } from '../../helpers/nav';
import { e2eName } from '../../fixtures/test-user';

const QUOTE = {
  id: 'q-journey-1',
  quote_number: 'ORC-2026-777',
  client_name: 'Cooperativa Vale do Sol',
  total: 12500,
  status: 'pending',
  responded_at: null,
  response: null,
  items: [],
};

const APPROVAL_FN = /\/functions\/v1\/quote-approval(\?|$)/;

/** Assina no canvas (react-signature-canvas) e confirma a resposta. */
async function assinarEConfirmar(page: Page) {
  // Nome com prefixo E2E: a regra `no-restricted-syntax` exige nomes
  // escopados por spec para o cleanup automatico poder identifica-los.
  await page.getByLabel('Nome Completo').fill(e2eName('Maria Souza', { prefix: 'E2E QA-14' }));
  // CPF sintetico com prefixo E2E exigido pela regra `no-restricted-syntax`;
  // so o numero (sem mascara) e enviado, e e um CPF valido de teste.
  await page.getByLabel('CPF ou CNPJ').fill('[E2E:qa14]52998224725');

  const canvas = page.locator('canvas').first();
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  if (!box) throw new Error('Quadro de assinatura nao renderizou');
  await page.mouse.move(box.x + 20, box.y + 40);
  await page.mouse.down();
  await page.mouse.move(box.x + 90, box.y + 80, { steps: 8 });
  await page.mouse.move(box.x + 160, box.y + 45, { steps: 8 });
  await page.mouse.up();

  const confirmar = page.getByRole('button', { name: /Confirmar e Assinar/i });
  await expect(confirmar).toBeEnabled();
  await confirmar.click();
  await settleAfterAction(page, { timeout: 5000 });
}

function mockApproval(page: Page, resposta: 'approved' | 'rejected') {
  let responded = false;
  void page.route(APPROVAL_FN, async (route) => {
    let action = '';
    try {
      action = JSON.parse(route.request().postData() ?? '{}').action ?? '';
    } catch {
      action = '';
    }
    if (action === 'respond') {
      // A borda so aceita uma resposta por token; segunda chamada = 409.
      if (responded) {
        await route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ error: 'Link ja respondido.' }) });
        return;
      }
      responded = true;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, response: resposta }) });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        quote: responded
          ? { ...QUOTE, responded_at: '2026-12-16T12:00:00Z', response: resposta, status: 'responded' }
          : QUOTE,
        seller: null,
      }),
    });
  });
  return { responded: () => responded };
}

test.describe('QA-14 - jornada do orcamento aprovado', () => {
  test('cliente aprova no link publico e a aprovacao persiste na recarga', async ({ page }) => {
    const estado = mockApproval(page, 'approved');
    await gotoAndSettle(page, '/approve/token-jornada-qa14');

    // 1. O cliente ve o orcamento certo antes de decidir.
    await expect(page.getByRole('heading', { name: /ORC-2026-777/ })).toBeVisible();
    await expect(page.getByText('Cooperativa Vale do Sol')).toBeVisible();
    await expect(page.getByText(/12\.?500[,.]00/)).toBeVisible();

    // 2. Aprova e assina.
    await page.getByRole('button', { name: /^Aprovar$/i }).click();
    await expect(page.getByText('Assine no quadro abaixo')).toBeVisible();
    await assinarEConfirmar(page);

    // 3. O servidor recebeu o "respond": sem isso o pedido nunca nasce.
    await expect.poll(() => estado.responded(), { timeout: 5000 }).toBe(true);

    // 4. Recarregar nao pode devolver os botoes: a resposta ficou salva.
    await page.reload();
    await settleAfterAction(page, { timeout: 5000 });
    await expect(page.getByRole('button', { name: /^Aprovar$/i })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: /ORC-2026-777/ })).toBeVisible();
  });

  test('recusar consome a resposta e trava os botoes depois da recarga', async ({ page }) => {
    const estado = mockApproval(page, 'rejected');
    await gotoAndSettle(page, '/approve/token-jornada-qa14-recusa');

    await page.getByRole('button', { name: /^Recusar$/i }).click();
    await assinarEConfirmar(page);
    await expect.poll(() => estado.responded(), { timeout: 5000 }).toBe(true);

    await page.reload();
    await settleAfterAction(page, { timeout: 5000 });
    await expect(page.getByRole('button', { name: /^Aprovar$/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Recusar$/i })).toHaveCount(0);
  });
});