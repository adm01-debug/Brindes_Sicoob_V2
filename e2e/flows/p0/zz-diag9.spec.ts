import { test, expect } from '@playwright/test';
import { mockAuthenticatedSession } from './_mocks';

test('diag9', async ({ page }) => {
  await mockAuthenticatedSession(page, { role: 'dev' });
  await page.goto('/admin/conexoes', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);
  await page.getByRole('tab', { name: /MCP/i }).first().click();
  await page.waitForTimeout(2000);
  const main = await page.evaluate(() => document.querySelector('main')?.innerText.replace(/\s+/g, ' ').slice(0, 1200));
  console.log('MCPMAIN', main);
  expect(true).toBe(true);
});
