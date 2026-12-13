/**
 * Fluxo: o painel do carrinho precisa continuar utilizável em janelas baixas.
 *
 * O popover acumula cabeçalho, lista de orçamentos e rodapé (saldo da verba,
 * subtotal e "Gerar Orçamento"). Antes do ajuste o `ScrollArea` limitava a
 * altura só no Root, que tem `overflow-hidden`: a lista era cortada em vez de
 * rolar e o rodapé saía da tela.
 *
 * jsdom não calcula layout, então `tests/components/cart/cart-header-scroll.test.tsx`
 * só prova a estrutura. Aqui, em Chromium, medimos o que importa:
 *  - a lista rola de fato (`scrollHeight > clientHeight`);
 *  - o saldo da verba e o CTA ficam inteiros dentro da janela;
 *  - rolar até o último orçamento não empurra o CTA para fora.
 *
 * Roda no project `chromium-public`: a sessão é sintética (JWT local expirado
 * nunca, REST todo mockado), então o cenário não depende das contas E2E nem
 * das secrets do projeto de QA.
 */
import { test, expect } from '@playwright/test';
import { Sel } from './fixtures/selectors';
import { gotoAndSettle } from './helpers/nav';
import {
  ACTIVE_CART_ITEMS,
  LONG_LIST_LENGTH,
  installFakeSession,
  mockBackend,
} from './helpers/cart-public-mock';

test.describe('Carrinho em janela baixa', () => {
  test('mantém a verba e o CTA visíveis enquanto a lista rola', async ({ page }) => {
    test.setTimeout(90_000);
    // 520px = janela baixa de notebook, onde o teto de altura do painel morde.
    await page.setViewportSize({ width: 1024, height: 520 });
    await installFakeSession(page);
    await mockBackend(page);

    await gotoAndSettle(page, '/');

    const trigger = page.locator(Sel.cart.trigger);
    await expect(trigger).toBeVisible({ timeout: 30_000 });
    await trigger.click();

    const drawer = page.locator(Sel.cart.drawer);
    await expect(drawer).toBeVisible();

    // O rodapé traz o saldo da verba e o CTA: ambos precisam caber inteiros.
    await expect(page.getByTestId('cart-pa-budget-balance')).toBeVisible();
    const cta = page.locator(Sel.cart.checkoutCta);
    await expect(cta).toBeInViewport({ ratio: 1 });

    // A lista completa foi renderizada…
    await expect(drawer.locator(Sel.cart.tab)).toHaveCount(LONG_LIST_LENGTH);

    // …e rola de verdade dentro do painel, em vez de ser cortada pelo Root.
    const viewport = drawer.locator(Sel.ext.radixScrollViewport).first();
    await expect(viewport).toBeVisible();
    const metrics = await viewport.evaluate((el) => ({
      clientHeight: el.clientHeight,
      scrollHeight: el.scrollHeight,
      overflowY: getComputedStyle(el).overflowY,
    }));
    expect(metrics.overflowY).toMatch(/auto|scroll/);
    expect(metrics.scrollHeight).toBeGreaterThan(metrics.clientHeight);

    // Rolar até o último orçamento não pode empurrar o CTA para fora.
    await viewport.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    // A rolagem de fato chegou ao fim: sem isso, um teto de altura errado
    // deixaria o último orçamento inalcançável.
    const scrolled = await viewport.evaluate((el) => ({
      top: el.scrollTop,
      max: el.scrollHeight - el.clientHeight,
    }));
    expect(scrolled.max).toBeGreaterThan(0);
    expect(scrolled.top).toBeGreaterThan(scrolled.max - 2);

    await expect(drawer.locator(Sel.cart.tab).last()).toBeInViewport();
    await expect(page.getByTestId('cart-pa-budget-balance')).toBeInViewport({ ratio: 1 });
    await expect(cta).toBeInViewport({ ratio: 1 });

    // O painel inteiro cabe na janela — era ele que sumia por baixo da dobra.
    const viewportHeight = page.viewportSize()!.height;
    const drawerBox = await drawer.boundingBox();
    const ctaBox = await cta.boundingBox();
    expect(drawerBox).not.toBeNull();
    expect(ctaBox).not.toBeNull();
    expect(drawerBox!.y).toBeGreaterThanOrEqual(0);
    expect(drawerBox!.y + drawerBox!.height).toBeLessThanOrEqual(viewportHeight + 1);
    expect(ctaBox!.y).toBeGreaterThan(0);
    expect(ctaBox!.y + ctaBox!.height).toBeLessThanOrEqual(viewportHeight);
  });

  test('orçamento ativo sem itens continua mostrando a lista em janela mínima', async ({ page }) => {
    test.setTimeout(90_000);
    // 295px é a janela em que o rodapé ausente zerava a lista: sem itens para
    // o orçamento ativo não há verba, subtotal nem CTA, mas o vendedor ainda
    // precisa trocar de orçamento.
    await page.setViewportSize({ width: 1024, height: 295 });
    await installFakeSession(page);
    // O primeiro orçamento está vazio (sem rodapé); o segundo tem itens, para
    // exercitar a volta do rodapé no mesmo painel.
    await mockBackend(page, [0, ACTIVE_CART_ITEMS, 0]);

    await gotoAndSettle(page, '/');

    const trigger = page.locator(Sel.cart.trigger);
    await expect(trigger).toBeVisible({ timeout: 30_000 });
    await trigger.click();

    const drawer = page.locator(Sel.cart.drawer);
    await expect(drawer).toBeVisible();
    await expect(drawer.locator(Sel.cart.tab)).toHaveCount(LONG_LIST_LENGTH);
    await expect(page.locator(Sel.cart.checkoutCta)).toHaveCount(0);

    const viewport = drawer.locator(Sel.ext.radixScrollViewport).first();
    await expect(viewport).toBeVisible();
    const metrics = await viewport.evaluate((el) => ({ clientHeight: el.clientHeight, scrollHeight: el.scrollHeight }));
    // A lista tem altura útil: com o teto reservando um rodapé inexistente ela
    // ficava sem rolagem e o último orçamento ficava inalcançável.
    expect(metrics.clientHeight).toBeGreaterThan(0);
    expect(metrics.scrollHeight).toBeGreaterThan(metrics.clientHeight);

    await viewport.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    const scrolled = await viewport.evaluate((el) => ({ top: el.scrollTop, max: el.scrollHeight - el.clientHeight }));
    expect(scrolled.max).toBeGreaterThan(0);
    expect(scrolled.top).toBeGreaterThan(scrolled.max - 2);

    await expect(drawer.locator(Sel.cart.tab).last()).toBeInViewport({ ratio: 1 });

    const viewportHeight = page.viewportSize()!.height;
    const drawerBox = await drawer.boundingBox();
    expect(drawerBox).not.toBeNull();
    expect(drawerBox!.y).toBeGreaterThanOrEqual(0);
    expect(drawerBox!.y + drawerBox!.height).toBeLessThanOrEqual(viewportHeight + 1);

    // Trocar para um orçamento com itens traz o rodapé de volta: a lista cede
    // altura e o CTA tem que continuar inteiro na janela.
    await page.setViewportSize({ width: 1024, height: 420 });
    const listWithoutFooter = await viewport.evaluate((el) => el.clientHeight);
    await drawer.locator('[data-cart-id="e2e-cart-1"]').click();

    const cta = page.locator(Sel.cart.checkoutCta);
    await expect(cta).toBeVisible();
    // `toBeVisible` nao pega conteudo recortado: o saldo tambem precisa caber.
    await expect(page.getByTestId('cart-pa-budget-balance')).toBeInViewport({ ratio: 1 });
    await expect(cta).toBeInViewport({ ratio: 1 });

    const listWithFooter = await viewport.evaluate((el) => el.clientHeight);
    expect(listWithFooter).toBeLessThan(listWithoutFooter);
    expect(listWithFooter).toBeGreaterThan(0);

    const reseated = await drawer.boundingBox();
    expect(reseated).not.toBeNull();
    expect(reseated!.y + reseated!.height).toBeLessThanOrEqual(page.viewportSize()!.height + 1);
  });
});

