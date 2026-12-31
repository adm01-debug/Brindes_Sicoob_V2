import { test } from '@playwright/test';
import { seededSession, SEEDED_USER_ID } from './_mocks';

test('diag7', async ({ page }) => {
  const { storageKey, session, user } = seededSession();
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: SEEDED_USER_ID, role: 'authenticated', aud: 'authenticated', aal: 'aal1', exp, iat: exp - 3600, session_id: 'e2e' })}.sig`;
  session.access_token = jwt;
  await page.addInitScript(([key, value]: [string, unknown]) => window.localStorage.setItem(key, JSON.stringify(value)), [storageKey, session]);
  const seen: string[] = [];
  await page.route(
    (url) => url.pathname.startsWith('/auth/v1/') || url.pathname.startsWith('/rest/v1/') || url.pathname.startsWith('/functions/v1/'),
    (route) => {
      const u = new URL(route.request().url());
      const { pathname } = u;
      const m = route.request().method();
      if (pathname.includes('/admin/') || pathname.includes('roles') || pathname.includes('role') || pathname.includes('permission') || pathname.includes('access') || pathname.includes('authz')) seen.push(`${m} ${pathname}${u.search}`);
      const json = (body: unknown) => route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify(body) });
      if (pathname.endsWith('/auth/v1/user')) return json({ ...user, factors: [], identities: [] });
      if (pathname === '/rest/v1/rpc/get_sicoob_access_state') return json([{ active: true }]);
      if (pathname === '/rest/v1/user_roles') return json([{ role: 'dev' }]);
      if (pathname === '/rest/v1/profiles') return json(m === 'PATCH' ? null : [{ user_id: user.id, full_name: 'Teste', email: user.email }]);
      if (pathname.startsWith('/functions/v1/')) return json({ allowed: true });
      return json([]);
    },
  );
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 500)));
  page.on('console', (msg) => { if (msg.type() === 'error' && !msg.text().includes('WebSocket')) console.log('CONSOLE', msg.text().slice(0, 300)); });
  await page.goto('/admin/seguranca/chaves', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3500);
  console.log('SEEN', JSON.stringify(seen.slice(0, 12), null, 1));
  console.log('PENDING', await page.locator('[data-route-pending]').count());
  console.log('ROOTCHILD', await page.evaluate(() => Array.from(document.getElementById('root')?.children ?? []).map((c) => c.tagName + '.' + (c.className || '').toString().slice(0, 60)).slice(0, 5)));
  console.log('BODY', (await page.evaluate(() => document.body.innerText)).slice(0, 200).replace(/\n+/g, ' | '));
});
