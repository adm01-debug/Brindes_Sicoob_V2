import { test } from '@playwright/test';
import { gotoAndSettle } from '../../helpers/nav';
import { SEEDED_USER_ID, mockAuthenticatedSession } from './_mocks';
const QUOTE_ID = '11111111-1111-4111-8111-111111111111';
test('diag4', async ({ page }) => {
  await mockAuthenticatedSession(page);
  const q = { id: QUOTE_ID, quote_number: 'ORC-E2E-0001', seller_id: SEEDED_USER_ID, status: 'approved', customer_name: 'Cooperativa E2E', total_amount: 1500, created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z' };
  await page.route((url) => url.pathname === '/rest/v1/quotes', (route) => route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify([q]) }));
  page.on('console', (m) => { const t = m.text(); if (/error|Erro|warn/i.test(t)) console.log('CONSOLE', t.slice(0, 160)); });
  await gotoAndSettle(page, `/orcamentos/${QUOTE_ID}`);
  await page.waitForTimeout(3000);
  console.log('URL0', page.url());
  console.log('HTML0', JSON.stringify((await page.content()).slice(0, 600)));
  const info = await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('button')).find((b) => /Converter em Pedido/.test(b.textContent || ''));
    if (!btn) return { found: false };
    const r = btn.getBoundingClientRect();
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    const chain: string[] = [];
    let el: Element | null = top;
    for (let i = 0; i < 4 && el; i++) { chain.push(`${el.tagName}.${(el.className || '').toString().slice(0, 60)}`); el = el.parentElement; }
    return { found: true, rect: { x: r.x, y: r.y, w: r.width, h: r.height }, top: chain, text: document.body.innerText.slice(0, 300) };
  });
  console.log('INFO', JSON.stringify(info));
  await page.screenshot({ path: 'e2e-artifacts/diag4.png', fullPage: false });
  const btns = await page.locator('button').allInnerTexts();
  console.log('BTNS', JSON.stringify(btns.slice(0, 30)));
  const body = await page.evaluate(() => document.body.innerText.slice(0, 1200));
  console.log('BODY', JSON.stringify(body));
});
