import { test, expect } from '../../fixtures/test-base';
import { mockAuthenticatedSession } from './_mocks';

test('diag8', async ({ page }) => {
  await mockAuthenticatedSession(page, { role: 'dev' });
  await page.goto('/admin/seguranca/chaves', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4000);
  const h1 = await page.locator('h1, h2, [role="heading"]').evaluateAll(els => els.map(e => (e.textContent||'').trim()).filter(Boolean).slice(0, 20));
  console.log('HEAD', JSON.stringify(h1));
  const tabs = await page.locator('[role="tab"]').evaluateAll(els => els.map(e => (e.textContent||'').trim()));
  console.log('TABS', JSON.stringify(tabs));
  const btns = await page.locator('button').evaluateAll(els => els.map(e => (e.textContent||'').trim()).filter(Boolean).slice(0, 25));
  console.log('BTNS', JSON.stringify(btns));
  const ids = await page.locator('[data-testid]').evaluateAll(els => els.map(e => e.getAttribute('data-testid')).slice(0, 80));
  console.log('IDS', JSON.stringify(ids));
  expect(true).toBe(true);
});
