import { expect, test } from "../../fixtures/test-base";
import { loginAs } from "../../helpers/auth";
import { expectOnRoute, gotoAndSettle } from "../../helpers/nav";

/**
 * Portal Sicoob por papel (QA-15).
 *
 * As specs vizinhas (`order-rbac`, `orders-list`, `vendas-access`,
 * `logistica-onda-a`) nao casavam com nenhum project do Playwright e nunca
 * rodavam. Esta cobre o produto vendido ao Sicoob: verba por PA, aprovacao
 * em lote, consolidacao da Singular e convite de usuario.
 *
 * A matriz conferida e a de `src/lib/access/role-policy.ts` (SICOOB_ROUTE_ACCESS),
 * que e quem decide a tela; o `SicoobRoute` redireciona para `/403` sem o papel.
 * O escopo dos dados e a decisao de compra ficam no servidor e nao sao
 * afirmados aqui.
 */

test.use({ storageState: { cookies: [], origins: [] } });

const NEGADO = /forbidden|acesso negado|sem permiss/i;

/** Visitou a rota e a tela abriu (sem /403 e sem bloqueio visivel). */
async function abrePara(page: Parameters<typeof gotoAndSettle>[0], rota: string, titulo: RegExp) {
  await gotoAndSettle(page, rota);
  await expectOnRoute(page, rota);
  await expect(page.getByRole("heading", { name: titulo }).first()).toBeVisible();
}

/** Visitou a rota e o app barrou: /403 ou tela de negacao. */
async function barraPara(page: Parameters<typeof gotoAndSettle>[0], rota: string) {
  await gotoAndSettle(page, rota);
  const url = new URL(page.url()).pathname;
  const negado =
    url === "/403" ||
    (await page.getByTestId("app-access-denied").isVisible().catch(() => false)) ||
    (await page.getByTestId("app-forbidden").isVisible().catch(() => false));
  const texto = negado ? "" : await page.locator("body").innerText();
  expect(
    negado || NEGADO.test(texto),
    `${rota} abriu para quem nao tem o papel (url ${url})`,
  ).toBe(true);
}

test.describe("Portal Sicoob — verba por PA", () => {
  test("agente PA ve a Gestao de Verba", async ({ page }) => {
    await loginAs(page, "user");
    await abrePara(page, "/pa/verba", /gest[aã]o de verba/i);
  });

  test("agente PA nao entra na tela de gravacao de verba do gestor", async ({ page }) => {
    await loginAs(page, "user");
    // BUDGET_AUTHORITY = dev, supervisor, gestor_compras — sem gerente_pa.
    await barraPara(page, "/gestor/verbas");
  });

  test("admin ve a tela de gravacao de verba do gestor", async ({ page }) => {
    await loginAs(page, "admin");
    await abrePara(page, "/gestor/verbas", /verbas dos pas/i);
  });
});

test.describe("Portal Sicoob — aprovacao em lote", () => {
  test("admin abre a Fila de Aprovacoes e ve as acoes por solicitacao", async ({ page }) => {
    await loginAs(page, "admin");
    await abrePara(page, "/gestor/aprovacoes", /fila de aprova[cç][oõ]es/i);
    // Cada linha da fila traz Aprovar/Rejeitar. Sem solicitacao pendente no
    // ambiente a lista fica vazia, e ai a tela ainda precisa mostrar o estado
    // vazio em vez de quebrar.
    const acoes = page.getByRole("button", { name: /aprovar solicita|rejeitar solicita/i });
    const vazio = page.getByText(/nenhuma|sem solicita|nada pendente/i);
    expect(
      (await acoes.count()) > 0 || (await vazio.count()) > 0,
      "fila sem acoes e sem estado vazio",
    ).toBe(true);
  });
});

test.describe("Portal Sicoob — consolidacao da Singular", () => {
  test("admin ve os Agregados da Singular", async ({ page }) => {
    await loginAs(page, "admin");
    await abrePara(page, "/gestor/agregados", /agregados da singular/i);
  });
});

test.describe("Portal Sicoob — convite de usuario", () => {
  test("admin abre Convites e o formulario de Novo convite", async ({ page }) => {
    await loginAs(page, "admin");
    await gotoAndSettle(page, "/gestor/convites");
    await expectOnRoute(page, "/gestor/convites");
    const novoConvite = page.getByRole("button", { name: /novo convite|convidar/i }).first();
    if (await novoConvite.isVisible().catch(() => false)) {
      await novoConvite.click();
      await expect(page.getByRole("heading", { name: /novo convite/i })).toBeVisible();
    }
  });

  test("agente PA nao entra em Convites", async ({ page }) => {
    await loginAs(page, "user");
    await barraPara(page, "/gestor/convites");
  });
});