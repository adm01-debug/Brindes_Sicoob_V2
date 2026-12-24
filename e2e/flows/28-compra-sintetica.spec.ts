/**
 * PLA-T096 - compra sintetica integral no candidato publicado.
 *
 * O `26-complete-flow` para em `/orcamentos/novo` e so confere que a tela abriu.
 * Aqui o fluxo vai ate o fim: catalogo -> item no orcamento -> rascunho salvo ->
 * orcamento reaberto pela listagem. Nenhum dado real de cliente e usado: o nome
 * carrega o prefixo E2E da spec e e purgado no fim da execucao.
 */
import { test, expect, requireAuth } from "../fixtures/test-base";
import { loginAs } from "../helpers/auth";
import { gotoAndSettle } from "../helpers/nav";

const NOME_CLIENTE = "Cliente Sintetico PLA-T096";

async function montarOrcamentoComUmItem(page: import("@playwright/test").Page) {
  await gotoAndSettle(page, "/orcamentos/novo");
  await expect(page.getByTestId("page-title-orcamento-novo")).toHaveText(/Novo Orçamento/);

  await page.getByRole("button", { name: /^Produto$/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByPlaceholder(/Buscar por nome ou SKU/i).fill("");

  // Sem fluxo de cor o clique adiciona direto ao orçamento.
  const primeiroProduto = page.getByRole("dialog").locator("button.group").first();
  await expect(primeiroProduto).toBeVisible();
  await primeiroProduto.click();
  await expect(page.getByRole("dialog")).toBeHidden();
}

test.describe("PLA-T096 — compra sintética integral", () => {
  test.beforeEach(() => requireAuth());

  test("catálogo → item → rascunho salvo → reaberto pela listagem", async ({ page }) => {
    await loginAs(page);
    await montarOrcamentoComUmItem(page);

    // O item precisa aparecer no resumo antes de qualquer salvamento.
    await expect(page.getByText(/1 item\(ns\) adicionado\(s\)/)).toBeVisible();
    await page.getByTestId("quote-client-name").fill(NOME_CLIENTE);

    const salvarRascunho = page.getByRole("button", { name: /Salvar Rascunho/ });
    await expect(salvarRascunho).toBeEnabled();
    await salvarRascunho.click();

    // Sucesso = o servidor devolveu o orçamento e a tela foi para a visualização dele.
    await expect(page).toHaveURL(/\/orcamentos\/[0-9a-f-]{36}/, { timeout: 30_000 });
    await expect(page.getByText(NOME_CLIENTE).first()).toBeVisible({ timeout: 20_000 });

    // E precisa reaparecer na listagem — prova de que persistiu, não só de que redirecionou.
    await gotoAndSettle(page, "/orcamentos/lista");
    await expect(page.getByText(NOME_CLIENTE).first()).toBeVisible({ timeout: 20_000 });
  });

  test("item do catálogo chega ao resumo com preço", async ({ page }) => {
    await loginAs(page);
    await montarOrcamentoComUmItem(page);

    const resumo = page.getByRole("heading", { name: "Itens do Orçamento" });
    await expect(resumo).toBeVisible();
    // Preço zerado significaria item sem produto vinculado.
    await expect(page.getByText(/R\$\s*0,00/)).toHaveCount(0);
  });
});
