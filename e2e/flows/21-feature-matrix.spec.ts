/**
 * Matriz cross-feature: valida fluxos que cruzam múltiplos módulos do app
 * em um único caminho. Cada cenário usa apenas seletores `data-testid`
 * (Sel.*) e tolera ausência de dados (skip-on-missing) para se adequar a
 * ambientes vazios. O objetivo é garantir que a navegação entre módulos
 * não quebra — não validar regras de negócio (cobertas em specs próprios).
 */
import { test, expect, requireAuth } from "../fixtures/test-base";
import { gotoAndSettle } from "../helpers/nav";
import { setCatalogFavorite } from "../helpers/favorites";
import { Sel } from "../fixtures/selectors";

test.describe("Cross-feature matrix", () => {
  test.beforeEach(() => requireAuth());

  test("Catálogo → Produto → Favoritar → Lista de Favoritos", async ({ page }) => {
    await gotoAndSettle(page, "/produtos");
    const card = page.locator(Sel.product.card).first();
    if (!(await card.count())) test.skip(true, "Catálogo vazio neste ambiente");

    await setCatalogFavorite(page, card, true);

    await gotoAndSettle(page, "/favoritos");
    await expect(page).toHaveURL(/favoritos/);
  });

  test("Produto → Comparar → Página de Comparação", async ({ page }) => {
    await gotoAndSettle(page, "/produtos");
    const card = page.locator(Sel.product.card).first();
    if (!(await card.count())) test.skip(true, "Catálogo vazio");
    // Não exigimos botão específico — apenas valida que /comparar abre limpa
    await gotoAndSettle(page, "/comparar");
    await expect(page).not.toHaveURL(/login/);
  });

  test("Carrinho → Checkout → Confirm dialog renderiza", async ({ page }) => {
    await gotoAndSettle(page, "/carrinhos");
    const cta = page.locator(Sel.cart.checkoutCta).first();
    // Sem CTA o carrinho está vazio: cobre o estado vazio em vez de passar em falso.
    if (!(await cta.isVisible().catch(() => false))) {
      await expect(
        page.getByRole("heading", { level: 3, name: /monte o carrinho perfeito/i }),
      ).toBeVisible();
      test.skip(true, "Nenhum carrinho ativo neste ambiente — estado vazio validado");
    }

    await cta.click();
    await expect(page.locator(Sel.cart.confirmDialog).first()).toBeVisible({ timeout: 8_000 });
    await expect(page.locator(Sel.cart.confirmDialogYes).first()).toBeVisible();
  });

  test("Orçamentos → Novo Orçamento → Wizard renderiza", async ({ page }) => {
    await gotoAndSettle(page, "/orcamentos/novo");
    await expect(page).toHaveURL(/orcamentos\/novo/);
    const wizard = page.locator(Sel.quote.wizard);
    if (await wizard.count()) await expect(wizard.first()).toBeVisible();
  });

  test("Coleções → Lista → não redireciona", async ({ page }) => {
    await gotoAndSettle(page, "/colecoes");
    await expect(page).toHaveURL(/colecoes/);
  });

  test("Mockup → Histórico → não redireciona", async ({ page }) => {
    await gotoAndSettle(page, "/mockups/historico");
    await expect(page).not.toHaveURL(/login/);
  });

  test("Magic Up → BI → Tendências (chain de navegação)", async ({ page }) => {
    await gotoAndSettle(page, "/magic-up");
    await expect(page).not.toHaveURL(/login/);
    await gotoAndSettle(page, "/ferramentas/bi");
    await expect(page).not.toHaveURL(/login/);
    await gotoAndSettle(page, "/tendencias");
    await expect(page).not.toHaveURL(/login/);
  });
});
