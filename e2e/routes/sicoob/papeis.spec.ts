import { expect, test } from "../../fixtures/test-base";
import { loginAs } from "../../helpers/auth";
import { expectOnRoute, gotoAndSettle } from "../../helpers/nav";

/**
 * Papéis do portal Sicoob (QA-15).
 *
 * As specs vizinhas (`order-rbac`, `orders-list`, `vendas-access`,
 * `logistica-onda-a`) não casavam com nenhum project do Playwright e nunca
 * rodavam. Aqui cada cenário parte do zero, autentica na persona certa e
 * confere o desfecho que a guarda de rota entrega:
 *
 *  - sem sessão      -> /login
 *  - agente PA         -> permitido no portal, negado no admin
 *  - supervisor/admin  -> permitido nas duas áreas
 *
 * `loginAs` reutiliza o par de credenciais de `.auth/` quando a persona é a
 * do storage global; as demais personas vem de `E2E_ADMIN_*` / `E2E_DEV_*`.
 */

test.use({ storageState: { cookies: [], origins: [] } });

const FORBIDDEN = /forbidden|acesso negado|sem permiss/i;

test.describe("Portal Sicoob — papéis", () => {
  test("auth guard: sem sessão, portal e admin caem em /login", async ({ page }) => {
    await gotoAndSettle(page, "/sicoob/pedidos");
    await expectOnRoute(page, /\/login/);
    await gotoAndSettle(page, "/admin/usuarios");
    await expectOnRoute(page, /\/login/);
  });

  test("auth guard: agente PA entra no portal e não no admin", async ({ page }) => {
    await loginAs(page, "user");

    await gotoAndSettle(page, "/sicoob/pedidos");
    await expectOnRoute(page, "/sicoob/pedidos");
    await expect(page.getByTestId("app-access-denied")).toHaveCount(0);

    // A área administrativa é fechada para o agente: ou mostra a tela de
    // negação, ou redireciona. Nunca renderiza a gestão de usuários.
    await gotoAndSettle(page, "/admin/usuarios");
    const blocked =
      (await page.getByTestId("app-access-denied").isVisible().catch(() => false)) ||
      (await page.getByTestId("app-forbidden").isVisible().catch(() => false)) ||
      /\/login|\/$/.test(new URL(page.url()).pathname);
    expect(blocked, `admin aberto para agente em ${page.url()}`).toBe(true);
  });

  test("auth guard: supervisor/admin entra nos pedidos e na gestão de usuários", async ({ page }) => {
    await loginAs(page, "admin");

    await gotoAndSettle(page, "/sicoob/pedidos");
    await expectOnRoute(page, "/sicoob/pedidos");
    await expect(page.locator("body")).not.toHaveText(FORBIDDEN);

    await gotoAndSettle(page, "/admin/usuarios");
    await expectOnRoute(page, "/admin/usuarios");
    await expect(page.getByTestId("app-access-denied")).toHaveCount(0);
  });
});
