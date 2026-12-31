import { test } from '@playwright/test';
import { seededSession, SEEDED_USER_ID } from './_mocks';

test('diag6', async ({ page }) => {
  const { storageKey, session, user } = seededSession();
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: SEEDED_USER_ID, role: 'authenticated', aud: 'authenticated', aal: 'aal1', exp, iat: exp - 3600, session_id: 'e2e' })}.sig`;
  session.access_token = jwt;
  await page.addInitScript(([key, value]: [string, unknown]) => window.localStorage.setItem(key, JSON.stringify(value)), [storageKey, session]);
  await page.route(
    (url) => url.pathname.startsWith('/auth/v1/') || url.pathname.startsWith('/rest/v1/') || url.pathname.startsWith('/functions/v1/'),
    (route) => {
      const { pathname } = new URL(route.request().url());
      const m = route.request().method();
      const json = (body: unknown) => route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify(body) });
      if (pathname.endsWith('/auth/v1/user')) return json({ ...user, factors: [], identities: [] });
      if (pathname === '/rest/v1/rpc/get_sicoob_access_state') return json([{ active: true }]);
      if (pathname === '/rest/v1/user_roles') return json([{ role: 'dev' }]);
      if (pathname === '/rest/v1/profiles') return json(m === 'PATCH' ? null : [{ user_id: user.id, full_name: 'Teste', email: user.email }]);
      if (pathname === '/functions/v1/full-op-diagnostics') return route.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify({ error: 'boom' }) });
      if (pathname.startsWith('/functions/v1/')) return json({ allowed: true });
      return json([]);
    },
  );
  await page.goto('/admin/seguranca/chaves', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  console.log('PENDINGINIT', await page.locator('[data-route-pending]').count());
  const tour = page.getByTestId('onboarding-tour');
  if (await tour.isVisible().catch(() => false)) {
    await tour.getByRole('button', { name: 'Pular', exact: true }).click();
    await tour.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => console.log('TOURNO'));
  }
  await page.waitForTimeout(800);
  console.log('PENDING2', await page.locator('[data-route-pending]').count());
  console.log('BODY2', (await page.evaluate(() => document.body.innerText)).slice(0, 300).replace(/\n+/g, ' | '));
  // remove overlay residual do Radix
  await page.evaluate(() => document.querySelector('div.fixed.inset-0.z-50')?.remove());
  const tab = page.getByRole('tab', { name: /Diagnóstico/i }).first();
  console.log('TABCOUNT', await tab.count());
  if (await tab.count()) {
    await tab.click({ timeout: 5000 }).catch((e) => console.log('TABERR', String(e).slice(0, 200)));
    await page.waitForTimeout(600);
    const btns = await page.evaluate(() => Array.from(document.querySelectorAll('button')).map((b) => b.textContent?.trim()).filter(Boolean).slice(-8));
    console.log('BTNS', JSON.stringify(btns));
    const run = page.getByRole('button', { name: /Executar diagnost|Executar diagn|Rodar/i }).first();
    console.log('RUNCOUNT', await run.count());
    if (await run.count()) {
      await run.click({ timeout: 5000 }).catch((e) => console.log('RUNERR', String(e).slice(0, 200)));
      await page.waitForTimeout(1200);
      console.log('AFTERRUN', (await page.evaluate(() => document.body.innerText)).slice(0, 400).replace(/\n+/g, ' | '));
    }
  }
});
