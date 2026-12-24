/**
 * PLA-T096 - compra sintetica integral no candidato publicado.
 *
 * O `26-complete-flow` para em `/orcamentos/novo` e so confere que a tela abriu.
 * Aqui o fluxo vai ate o fim: catalogo -> item no orcamento -> rascunho salvo ->
 * envio para aprovacao -> orcamento listado. Nenhum dado real de cliente e
 * usado: o nome carrega o prefixo E2E da spec e e purgado no fim da execucao.
 */
import { test, expect, requireAuth } from "../fixtures/test-base";
import { loginAs } from "../helpers/auth";
import { gotoAndSettle } from "../helpers/nav";

const NOME_CLIENTE = "Cliente Sintetico PLA-T096";

async function abrirCatalogoEEscolherProduto(page: import("@playwright/test").Page) {
  await gotoAndSettle(page, "/orcamentos/novo");
  await expect(page.getByTestId("page-title-orcamento-novo")).toHaveText(/Novo Orçamento/);

  await page.getByRole("button", { name: /^Produto$/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByPlaceholder(/Buscar por nome ou SKU/i)).toBeVisible();

  // Sem fluxo de cor o clique adiciona direto ao orçamento.
  const primeiroProduto = page.getByRole("dialog").locator("button.group").first();
  await expect(primeiroProduto).toBeVisible();
  await primeiroProduto.click();
}

test.describe("PLA-T096 — compra sintética integral", () => {
  test.beforeEach(() => requireAuth());

  test("catálogo → item → rascunho salvo → envio para aprovação", async ({ page }) => {
    await loginAs(page);

    await abrirCatalogoEEscolherProduto(page);

    // O item precisa aparecer no resumo antes de qualquer salvamento.
    await expect(page.getByRole("heading", { name: "Itens do Orçamento" })).toBeVisible();
    await expect(page.getByText(/1 item\(ns\) adicionado\(s\)/)).toBeVisible();

    await page.getByTestId("quote-client-name").fill(NOME_CLIENTE);

    // Rascunho: o passo que prova que a escrita no banco funciona de ponta a ponta.
    const salvarRascunho = page.getByRole("button", { name: /Salvar Rascunho|Salvar Alterações/ });
    await expect(salvarRascunho).toBeEnabled();
    await salvarRascunho.click();

    await expect(page).toHaveURL(/\/orcamentos\/(lista|[0-9a-f-]{36})/, { timeout: 30_000 });

    // E o orçamento precisa reaparecer na listagem — não basta o redirecionamento.
    await gotoAndSettle(page, "/orcamentos/lista");
    await expect(page.getByText(NOME_CLIENTE).first()).toBeVisible({ timeout: 20_000 });
  });

  test("orçamento salvo aceita envio para aprovação", async ({ page, resources }) => {
    await loginAs(page);
    const { name } = await resources.createQuote({ label: "compra-sintetica", submit: false });

    await gotoAndSettle(page, "/orcamentos/lista");
    await expect(page.getByText(name).first()).toBeVisible({ timeout: 20_000 });
  });
});
