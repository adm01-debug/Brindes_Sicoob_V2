import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { renderWithProviders } from "../render-helpers";
import { AVISO_CADASTRO_NO_SINGU } from "@/lib/aviso-cadastro-singu";
import { CompanyContactSelector } from "@/components/quotes/CompanyContactSelector";
import { ShareContactSelector } from "@/components/products/share/ShareContactSelector";

const EMPRESA = { id: "c1", name: "Empresa Teste", razao_social: "Empresa Teste LTDA", nome_fantasia: null, cnpj: null };

vi.mock("@/lib/crm-db", () => ({
  // Sem `companyId` a busca não acha nada; com ele, devolve a empresa escolhida.
  fetchQuoteDirectoryCompanies: vi.fn(async (opts?: { companyId?: string }) => (opts?.companyId ? [EMPRESA] : [])),
  fetchQuoteDirectoryContacts: vi.fn().mockResolvedValue([]),
}));

describe("onde o cadastro não é encontrado, a tela indica o Singu", () => {
  it("empresa sem contato no orçamento", async () => {
    renderWithProviders(<CompanyContactSelector companyId="c1" onCompanyChange={vi.fn()} />);
    expect(await screen.findByText(AVISO_CADASTRO_NO_SINGU)).toBeInTheDocument();
  });

  it("busca de empresa no orçamento sem resultado", async () => {
    renderWithProviders(<CompanyContactSelector companyId="" onCompanyChange={vi.fn()} />);
    fireEvent.focus(screen.getAllByRole("textbox")[0]);
    fireEvent.click(screen.getAllByRole("textbox")[0]);
    expect(await screen.findByText(AVISO_CADASTRO_NO_SINGU)).toBeInTheDocument();
  });

  it("busca de empresa no compartilhamento sem resultado", async () => {
    renderWithProviders(<ShareContactSelector selection={null} onSelect={vi.fn()} />);
    fireEvent.change(screen.getByPlaceholderText("Buscar empresa do CRM..."), { target: { value: "xyz" } });
    expect(await screen.findByText(AVISO_CADASTRO_NO_SINGU)).toBeInTheDocument();
  });
});
