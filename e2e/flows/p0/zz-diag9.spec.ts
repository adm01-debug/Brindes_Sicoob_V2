import { test, expect } from '../../fixtures/test-base';
import { mockAuthenticatedSession, mockEdgeFunctionFailure } from './_mocks';

test('diag9', async ({ page }) => {
  await mockAuthenticatedSession(page, { role: 'dev' });
  await mockEdgeFunctionFailure(page, 'full-op-diagnostics', 500, { error: 'boom' });
  await page.goto('/admin/seguranca/chaves', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);
  console.log('PEND', await page.locator('[data-route-pending]').count());
  console.log('BODY', (await page.locator('body').innerText()).replace(/\s+/g,' ').slice(0, 300));
  const ids = await page.locator('[data-testid]').evaluateAll(els => els.map(e => e.getAttribute('data-testid')).slice(-12));
  console.log('IDS', JSON.stringify(ids));
  expect(true).toBe(true);
});
