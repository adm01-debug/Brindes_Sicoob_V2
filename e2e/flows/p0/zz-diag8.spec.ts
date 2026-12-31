import { test, expect } from '../../fixtures/test-base';
import { mockAuthenticatedSession } from './_mocks';

test('diag8', async ({ page }) => {
  await page.addInitScript(() => {
    // @ts-ignore
    if (window.__patched) return; window.__patched = true;
    const O = window.fetch;
    // @ts-ignore
    window.fetch = async function (...a: any[]) {
      const u = String(a[0]?.url ?? a[0]);
      if (u.includes('/rest/v1/user_roles') || u.includes('/auth/v1/user')) console.log('UR>', u.replace(/^https?:\/\/[^/]+/, '').slice(0, 70));
      const res = await O(...(a as any));
      if (u.includes('/rest/v1/user_roles') || u.includes('/auth/v1/user')) {
        const t = await res.clone().text();
        console.log('UR<', res.status, '=>', t.slice(0, 200));
      }
      return res;
    };
    const XO = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (m: any, u: any, ...rest: any[]) {
      if (String(u).includes('/auth/v1')) console.log('XHR>', m, String(u).slice(0, 70));
      return (XO as any).call(this, m, u, ...rest);
    } as any;
  });
  page.on('console', m => { const t = m.text(); if (/^(UR|XHR)/.test(t)) console.log('C', t.slice(0, 300)); });
  await mockAuthenticatedSession(page, { role: 'dev' });
  await page.goto('/admin/seguranca/chaves', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6000);
  console.log('PEND', await page.locator('[data-route-pending]').count());
  const dump = await page.evaluate(() => {
    const d = document.querySelector('[data-route-pending]');
    const main = d?.closest('main');
    const html = main ? main.outerHTML : 'no-main';
    const roles = Array.from(document.querySelectorAll('[role="dialog"],[role="alertdialog"]')).map(e => (e.textContent||'').replace(/\s+/g,' ').slice(0,80));
    // react props on a child
    let props = '';
    try {
      const el = d; const k = Object.keys(el as any).find(k => k.startsWith('__reactFiber') || k.startsWith('__reactInternalInstance'));
      let f = (el as any)[k!]; let names: string[] = [];
      let n = f; while (n && names.length < 40) { const t = n.type; names.push(typeof t === 'string' ? t : (t?.displayName || t?.name || String(t))); n = n.return; }
      props = names.join(' < ');
    } catch (e) { props = 'ERR ' + String(e); }
    return { html: html.slice(0, 500), roles, props, path: location.pathname };
  });
  console.log('DUMP', JSON.stringify(dump));
  expect(true).toBe(true);
});
