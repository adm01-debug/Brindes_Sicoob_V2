/**
 * PLB-53: o painel do carrinho em 320 px de largura e sem mouse.
 *
 * O jsdom não calcula layout nem dá foco real, então `tests/components/cart/
 * cart-header-scroll.test.tsx` só prova estrutura e contrato de evento. Aqui,
 * em Chromium:
 *  - em 320 px o gatilho do cabeçalho não é renderizado (`hidden sm:block`) e o
 *    único FAB é `lg:block`; o caminho real para o orçamento é a barra inferior
 *    ("Carrinhos" → `/carrinhos`). O painel do carrinho do cabeçalho precisa
 *    caber na tela sem criar rolagem horizontal e manter o CTA inteiro à vista;
 *  - em telas onde o gatilho existe, ele abre com Enter e o seletor de
 *    orçamento troca de cartão com Enter/Espaço, sem mouse.
 *
 * Roda no project `chromium-public` (sessão sintética, REST mockado) — mesmo
 * harness de `helpers/cart-public-mock`.
 */
import { test, expect, type Page } from '@playwright/test';
import { Sel } from './fixtures/selectors';
import { gotoAndSettle } from './helpers/nav';
import { installFakeSession, mockBackend } from './helpers/cart-public-mock';

const LARGURA_320 = { width: 320, height: 640 };
const LARGURA_DESKTOP = { width: 1024, height: 800 };

async function abrirHome(page: Page, viewport: { width: number; height: number }) {
  await page.setViewportSize(viewport);
  await installFakeSession(page);
  await mockBackend(page);
  await gotoAndSettle(page, '/');
}

/** Diferença entre a largura do documento e a da janela: > 0 é rolagem horizontal. */
function excessoHorizontal(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

test.describe('Carrinho em 320 px e por teclado', () => {
  test('em 320 px o painel cabe na tela e não cria rolagem horizontal', async ({ page }) => {
    test.setTimeout(90_000);
    await abrirHome(page, LARGURA_320);

    const navMobile = page.getByRole('navigation', { name: 'Navegação principal mobile' });
    await expect(navMobile).toBeVisible({ timeout: 30_000 });
    expect(await excessoHorizontal(page)).toBeLessThanOrEqual(1);

    // O painel do carrinho é aberto pelo evento público `open-seller-cart`
    // (mesmo caminho do FAB de desktop); o gatilho não existe em 320 px.
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('open-seller-cart')));

    const painel = page.locator(Sel.cart.drawer);
    await expect(painel).toBeVisible();

    const caixa = await painel.boundingBox();
    expect(caixa).not.toBeNull();
    expect(caixa!.x).toBeGreaterThanOrEqual(-1);
    expect(caixa!.x + caixa!.width).toBeLessThanOrEqual(LARGURA_320.width + 1);

    expect(await excessoHorizontal(page)).toBeLessThanOrEqual(1);
    await expect(page.locator(Sel.cart.checkoutCta)).toBeInViewport({ ratio: 1 });
  });

  test('abre com Enter e troca de orçamento pelo teclado', async ({ page }) => {
    test.setTimeout(90_000);
    await abrirHome(page, LARGURA_DESKTOP);

    const gatilho = page.locator(Sel.cart.trigger);
    await expect(gatilho).toBeVisible({ timeout: 30_000 });
    await gatilho.focus();
    await expect(gatilho).toBeFocused();
    await page.keyboard.press('Enter');

    const painel = page.locator(Sel.cart.drawer);
    await expect(painel).toBeVisible();

    // O cabeçalho do cartão precisa ser um botão focável: antes era div + onClick.
    const seletor = page.getByRole('button', { name: /selecionar o orçamento de cooperativa 1/i });
    await expect(seletor).toBeVisible();
    await expect(seletor).toHaveAttribute('aria-pressed', 'false');
    await seletor.focus();
    await expect(seletor).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(painel.locator(Sel.cart.tab).nth(1)).toHaveAttribute('data-active', 'true');

    await seletor.focus();
    await page.keyboard.press('Space');
    await expect(painel.locator(Sel.cart.tab).nth(1)).toHaveAttribute('data-active', 'true');
  });
});
