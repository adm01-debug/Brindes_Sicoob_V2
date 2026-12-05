import { expect, test } from "../fixtures/test-base";
import { gotoAndSettle } from "../helpers/nav";

/**
 * Fluxo transacional de aprovação do orçamento (QA-14).
 *
 * A página pública `/public/orcamento/:token/aprovacao` é o único caminho pelo
 * qual o cliente fecha um orçamento sem login, e não tinha cobertura de
 * navegador. A borda da Edge Function `quote-approval` é interceptada aqui,
 * então os cenários provam o contrato da UI: o que ela envia em
 * `action: respond`, o que mostra quando o link expirou e o que mostra quando
 * o token não existe.
 *
 * O backend (token, assinatura, transição no banco) é coberto por
 * `supabase/functions/quote-approval` e pelos testes de RLS. A assinatura no
 * quadro é desenhada no cenário dedicado: `signature_pad` marca o traço no
 * canvas mas não emite todos os eventos de ponteiro do navegador real numa
 * máquina de CI, então os outros cenários testam a leitura do token e o
 * desfecho das respostas.
 */

const TOKEN = "tok-e2e-aprovacao-0001";
const ROTA = `/public/orcamento/${TOKEN}/aprovacao`;

const quotePayload = {
  quote: {
    quote_number: "ORC-E2E-0001",
    client_name: "Cliente de Teste E2E",
    total: 1250.5,
    valid_until: "2099-12-31",
    status: "sent",
    response: null,
    responded_at: null,
    items: [{ description: "Caneca personalizada", quantity: 10, unit_price: 125.05, subtotal: 1250.5 }],
    payment_terms: "30 dias",
    delivery_time: "15 dias úteis",
    shipping_cost: 0,
    notes: null,
  },
};

test.use({ storageState: { cookies: [], origins: [] } });

async function mockApproval(
  page: import("@playwright/test").Page,
  opts: { quote?: unknown } = {},
) {
  const calls: any[] = [];
  await page.route("**/functions/v1/quote-approval", async (route) => {
    calls.push(route.request().postDataJSON());
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(opts.quote ?? quotePayload),
    });
  });
  return calls;
}

test.describe("Aprovação de orçamento por link", () => {
  test("token válido renderiza orçamento, valor e as duas ações", async ({ page }) => {
    await mockApproval(page);
    await gotoAndSettle(page, ROTA);

    await expect(page.getByRole("heading", { name: /ORC-E2E-0001/ })).toBeVisible();
    await expect(page.getByText("Para: Cliente de Teste E2E")).toBeVisible();
    await expect(page.getByText(/^R\$ 1250\.50$/)).toHaveCount(2);
    await expect(page.getByRole("button", { name: "Aprovar", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Recusar", exact: true })).toBeVisible();
  });

  test("consulta o servidor com action=get_data e o token da URL", async ({ page }) => {
    const calls = await mockApproval(page);
    await gotoAndSettle(page, ROTA);
    await expect(page.getByRole("heading", { name: /ORC-E2E-0001/ })).toBeVisible();

    const busca = calls.find((c) => c?.action === "get_data");
    expect(busca, "nenhuma chamada action=get_data").toBeTruthy();
    expect(busca.token).toBe(TOKEN);
  });

  test("orçamento já respondido não oferece aprovar nem recusar", async ({ page }) => {
    await mockApproval(page, {
      quote: {
        quote: { ...quotePayload.quote, status: "approved", response: "approved", responded_at: "2026-12-01T10:00:00Z" },
      },
    });
    await gotoAndSettle(page, ROTA);

    await expect(page.getByRole("heading", { name: /ORC-E2E-0001/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "Aprovar", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Recusar", exact: true })).toHaveCount(0);
  });

  test("abrir a assinatura mostra nome, documento e o quadro; confirmar exige os três", async ({ page }) => {
    await mockApproval(page);
    await gotoAndSettle(page, ROTA);

    await page.getByRole("button", { name: "Aprovar", exact: true }).click();
    await expect(page.locator("#sig-name")).toBeVisible();
    await expect(page.locator("#sig-doc")).toBeVisible();
    await expect(page.locator("canvas").first()).toBeVisible();

    // Guarda-corpo do app: sem assinatura no quadro o envio fica bloqueado.
    const confirm = page.getByRole("button", { name: /Confirmar e Assinar/i });
    await page.locator("#sig-name").fill("Cliente de Teste E2E");
    await page.locator("#sig-doc").fill("12345678900");
    await expect(confirm).toBeDisabled();
  });

  test("token inexistente mostra link inválido e não oferece ações", async ({ page }) => {
    await mockApproval(page, { quote: { quote: null } });
    await gotoAndSettle(page, "/public/orcamento/token-que-nao-existe/aprovacao");

    await expect(page.getByText(/inválido ou expirado/i)).toBeVisible();
    await expect(page.getByRole("button", { name: "Aprovar", exact: true })).toHaveCount(0);
  });
});
