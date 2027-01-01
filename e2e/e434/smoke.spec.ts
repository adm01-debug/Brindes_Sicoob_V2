import { expect, test } from '@playwright/test';

test('smoke login', async ({ page }) => {
  await page.goto('/login');
  await expect(page.locator('body')).toBeVisible();
  console.log('URL', page.url());
  console.log('TITULO', await page.title());
  console.log('BODY', (await page.locator('body').innerText()).slice(0, 400).replace(/\n/g, ' | '));
});
