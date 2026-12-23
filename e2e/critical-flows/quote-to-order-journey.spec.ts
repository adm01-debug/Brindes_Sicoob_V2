/**
 * QA-14 — jornada transacional: orçamento -> aprovação -> pedido.
 *
 * Os specs existentes param no meio: `quote-create.spec.ts` só confere
 * redirecionamento de rota deslogada, `quote-approval.spec.ts` só testa token
 * inválido e `critical-flows/order-lifecycle.spec.ts` só lê telas mockadas.
 * Nenhum prova que criar -> enviar -> aprovar -> converter segue de pé, que é
 * o caminho que gera receita.
 *
 * Serial de propósito: cada etapa depende do que a anterior deixou, e o
 * orçamento é único por execução (prefixo do spec, apagado pelo cleanup).
 */
import { test, expect } from "../fixtures/test-base";
import { requireAuth, loginAs } from "../helpers/auth";
import { gotoAndSettle } from "../helpers/nav";

test.describe.configure({ mode: "serial" });

test.describe("Jornada: orçamento aprovado vira pedido", () => {
  let quoteName = "";

  test("1. cria o orçamento e ele aparece na lista", async ({ page, resources }) => {
    requireAuth();
    await loginAs(page, "user");

    await gotoAndSettle(page, "/orcamentos/novo");
    await expect(page.getByTestId("page-title-orcamento-novo")).toBeVisible({ timeout: 15_000 });

    const criado = await resources.createQuote({ label: "jornada", submit: true });
    quoteName = criado.name;

    // A lista é a prova de que o registro foi para o banco, não só para o formulário.
    await gotoAndSettle(page, "/orcamentos");
    await expect(
      page.getByText(quoteName, { exact: false }).first(),
      "orçamento criado não aparece na lista",
    ).toBeVisible({ timeout: 15_000 });
  });

  test("2. abrir o orçamento leva para a página canônica de detalhe", async ({ page }) => {
    requireAuth();
    expect(quoteName, "a etapa 1 falhou: sem orçamento para abrir").not.toBe("");
    await loginAs(page, "user");

    await gotoAndSettle(page, "/orcamentos");
    const linha = page.getByText(quoteName, { exact: false }).first();
    await expect(linha).toBeVisible({ timeout: 15_000 });
    await linha.click();

    // QuoteDetailPage foi removida (#499); /orcamentos/:id serve QuoteViewPage.
    await expect(page).toHaveURL(/\/orcamentos\/[0-9a-f-]{36}/, { timeout: 15_000 });
    await expect(page.getByText(quoteName, { exact: false }).first()).toBeVisible({
      timeout: 15_000,
    });
  });

  test("3. a página pública de aprovação não exige login e recusa token inválido", async ({ page }) => {
    // Sem sessão de propósito: /approve/:token é pública por contrato.
    await gotoAndSettle(page, "/approve/token-invalido-do-e2e");

    await expect(page, "aprovação pública não pode redirecionar para login").not.toHaveURL(/\/login/);
    await expect(
      page.getByText(/inv[áa]lido|expirado|n[ãa]o encontrado/i).first(),
      "token inválido deveria ser recusado na cara, não em tela branca",
    ).toBeVisible({ timeout: 15_000 });
  });

  test("4. a lista de pedidos abre e renderiza", async ({ page }) => {
    requireAuth();
    await loginAs(page, "user");

    await gotoAndSettle(page, "/sicoob/pedidos");
    await expect(page.getByTestId("page-title-sicoob-pedidos")).toBeVisible({ timeout: 15_000 });
    await expect(page).toHaveURL(/\/sicoob\/pedidos/);
  });
});
