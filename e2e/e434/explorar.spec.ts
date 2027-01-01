import { expect, test } from '@playwright/test';
import { instalarBackendSimulado, sessaoPara, storageKeyDaSessao } from '../support/backend-simulado';

for (const papel of ['vendedor', 'supervisor'] as const) {
test('explorar ' + papel, async ({ page }) => {
  await instalarBackendSimulado(page, sessaoPara(papel));
  await page.addInitScript(([k, v]) => {
    window.localStorage.setItem(k, v);
    const orig = history.replaceState.bind(history);
    (window as unknown as Record<string, unknown>).__hist = [];
    const push = history.pushState.bind(history);
    history.pushState = function (s: unknown, t: string, u?: string | URL | null) { (window as unknown as { __hist: string[] }).__hist.push('push ' + String(u)); return push(s, t, u); };
    const rep = history.replaceState.bind(history);
    history.replaceState = function (s: unknown, t: string, u?: string | URL | null) { (window as unknown as { __hist: string[] }).__hist.push('replace ' + String(u)); return rep(s, t, u); };
    orig(null, '', '/');
  }, [storageKeyDaSessao('https://e434.invalid'), JSON.stringify({ access_token: 'x', refresh_token: 'y', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now()/1000)+3600, user: { id: '00000000-0000-4000-8000-000000005001', aud: 'authenticated', role: 'authenticated', email: 'x@e434.invalid' } })]);
  await page.goto('/');
  await page.waitForTimeout(4000);
  console.log('PAPEL', papel, 'URL', page.url(), 'HIST', JSON.stringify(await page.evaluate(() => (window as unknown as { __hist: string[] }).__hist)));
});
}
