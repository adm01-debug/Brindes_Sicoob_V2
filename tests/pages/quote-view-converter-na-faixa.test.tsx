/**
 * E019: "Converter em Pedido" na faixa de orçamento aprovado disparava a ação
 * `convert_to_order`, que a página não tratava. No celular é o único caminho,
 * porque o botão do topo fica oculto abaixo de `md`.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const { convert, estado } = vi.hoisted(() => ({
  convert: vi.fn(),
  estado: { status: "approved" },
}));

const vazio = vi.hoisted(() => () => null);

vi.mock("@/pages/quote-view/useQuoteViewData", () => ({
  useQuoteViewData: () => ({
    quote: { id: "q1", quote_number: "ORC-1", status: estado.status, items: [], total: 100 },
    isLoadingQuote: false,
    fetchQuote: vi.fn().mockResolvedValue(null),
    setQuote: vi.fn(),
    handleShareLink: vi.fn(),
  }),
}));
vi.mock("@/hooks/orders/useOrders", () => ({
  useConvertQuoteToOrder: () => ({ mutate: convert, isPending: false }),
}));
vi.mock("@/contexts/OrganizationContext", () => ({ useOrganization: () => ({ currentOrg: { id: "org1" } }) }));
vi.mock("@/hooks/useTransactionalEmail", () => ({ sendTransactionalEmail: vi.fn() }));
vi.mock("@/hooks/useDiscountApproval", () => ({ useDiscountApproval: () => ({ getApprovalStatus: vi.fn() }) }));
vi.mock("@/hooks/useQuoteAccessLog", () => ({ registrarAcessoOrcamento: vi.fn() }));
vi.mock("@/components/seo/PageSEO", () => ({ PageSEO: vazio }));
vi.mock("@/components/quotes/QuoteHistoryPanel", () => ({ QuoteHistoryPanel: vazio }));
vi.mock("@/components/quotes/QuoteOrderBadge", () => ({ QuoteOrderBadge: vazio }));
vi.mock("@/components/quotes/QuoteCrmBadge", () => ({ QuoteCrmBadge: vazio }));
vi.mock("@/components/quotes/ConvertedQuoteNotice", () => ({ ConvertedQuoteNotice: vazio }));
vi.mock("@/components/quotes/QuoteStatusTimeline", () => ({ QuoteStatusTimeline: vazio }));
vi.mock("@/components/quotes/QuoteValidityBanner", () => ({ QuoteValidityBanner: vazio }));
vi.mock("@/components/quotes/ReorderCatalogValidityBanner", () => ({ ReorderCatalogValidityBanner: vazio }));
vi.mock("@/components/quotes/ReopenExpiredQuoteButton", () => ({ ReopenExpiredQuoteButton: vazio }));
vi.mock("@/components/quotes/QuoteSingularApprovalActions", () => ({ QuoteSingularApprovalActions: vazio }));
vi.mock("@/components/quotes/QuoteMobileActionBar", () => ({ QuoteMobileActionBar: vazio }));
vi.mock("@/components/quotes/QuoteSingularRequestButton", () => ({ QuoteSingularRequestButton: vazio }));
vi.mock("@/components/quotes/QuoteCommentsSection", () => ({ QuoteCommentsSection: vazio }));
vi.mock("@/components/quotes/QuoteSupplierProposalsCard", () => ({ QuoteSupplierProposalsCard: vazio }));
vi.mock("@/components/quotes/QuoteAccessLogCard", () => ({ QuoteAccessLogCard: vazio }));
vi.mock("@/components/quotes/QuoteApprovalLinkCard", () => ({ QuoteApprovalLinkCard: vazio }));
vi.mock("@/components/quotes/QuoteVersionHistory", () => ({ QuoteVersionHistory: vazio }));
vi.mock("@/components/quotes/QuoteApprovalNotes", () => ({ QuoteApprovalNotes: vazio }));
vi.mock("@/components/quotes/QuoteDiscountApprovalActions", () => ({
  QuoteDiscountApprovalActions: vazio,
  useCanRespondDiscountApproval: () => false,
}));
vi.mock("@/components/quotes/TagManager", () => ({ TagManager: vazio }));
vi.mock("@/components/quotes/QuoteWhatsAppShare", () => ({ QuoteWhatsAppShare: vazio }));
vi.mock("@/components/quotes/QuoteClientInfo", () => ({ QuoteClientInfo: vazio }));
vi.mock("@/components/quotes/QuoteItemsTable", () => ({ QuoteItemsTable: vazio }));
vi.mock("@/components/quotes/QuoteTotalsSummary", () => ({ QuoteTotalsSummary: vazio }));
vi.mock("@/components/quotes/PdfGenerationDialog", () => ({ PdfGenerationDialog: vazio }));

import QuoteViewPage from "@/pages/QuoteViewPage";

function abrirPelaFaixa() {
  render(
    <MemoryRouter initialEntries={["/orcamentos/q1"]}>
      <Routes><Route path="/orcamentos/:id" element={<QuoteViewPage />} /></Routes>
    </MemoryRouter>,
  );
  // jsdom não aplica `hidden md:flex`, então o botão do topo também aparece aqui.
  const botoes = screen.getAllByRole("button", { name: "Converter em Pedido" });
  expect(botoes).toHaveLength(2);
  const faixa = screen.getByText("Orçamento Aprovado").closest("div.rounded-2xl");
  const naFaixa = botoes.find((botao) => faixa?.contains(botao));
  fireEvent.click(naFaixa!);
}

describe("QuoteViewPage — converter pela faixa de orçamento aprovado (E019)", () => {
  beforeEach(() => {
    convert.mockReset();
    estado.status = "approved";
  });

  it.each(["approved", "approved_singular"])("status %s: o clique abre a confirmação", (status) => {
    estado.status = status;
    abrirPelaFaixa();
    expect(screen.getByRole("alertdialog", { name: /converter orçamento em pedido/i })).toBeInTheDocument();
    expect(convert).not.toHaveBeenCalled();
  });

  it("Cancelar fecha sem criar pedido", async () => {
    abrirPelaFaixa();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(convert).not.toHaveBeenCalled();
  });

  it("Confirmar converte uma única vez, com o orçamento aberto", () => {
    abrirPelaFaixa();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar Conversão" }));
    expect(convert).toHaveBeenCalledTimes(1);
    expect(convert).toHaveBeenCalledWith({ quoteId: "q1", organizationId: "org1" }, expect.anything());
  });
});
