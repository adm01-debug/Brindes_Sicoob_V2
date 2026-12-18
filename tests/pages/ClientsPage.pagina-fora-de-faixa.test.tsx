/**
 * Lista de clientes: quando a base encolhe (remoção, ou filtro que o bridge
 * aplica no servidor), `totalPages` cai e o índice da página ficava fora de
 * faixa — lista vazia, rodapé "Página 3 de 2" e "Próxima" desabilitada.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { renderWithProviders } from "../components/render-helpers";

const estado = vi.hoisted(() => ({ totalPages: 3 }));

vi.mock("@/hooks/useCrmCompanies", () => ({
  useCrmClientsPage: ({ pageIndex }: { pageIndex: number }) => ({
    data: {
      clients: [{ id: `cliente-${pageIndex}`, razao_social: `Cliente ${pageIndex}`, is_customer: true }],
      filteredCount: estado.totalPages * 100,
      totalPages: estado.totalPages,
      kpis: { totalCount: estado.totalPages * 100 },
    },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  fetchAllCrmCompanies: vi.fn(),
}));

vi.mock("@/hooks/useClientsPortfolioKpis", () => ({
  useClientsPortfolioKpis: () => ({ data: undefined, isLoading: false, isError: false }),
}));

vi.mock("@/components/clients/ClientCard", () => ({
  ClientCard: ({ client }: { client: { id: string } }) => <div>{client.id}</div>,
}));

async function abrirListaDeClientes() {
  const mod = await import("@/pages/ClientsPage");
  const Component = mod.default;
  return renderWithProviders(<Component />, { route: "/clientes" });
}

/** Texto do rodapé de paginação ("Página N de M"). */
function rodape() {
  return screen.getByText(/Página \d+ de \d+/).textContent;
}

describe("ClientsPage — índice de página fora de faixa", () => {
  beforeEach(() => {
    estado.totalPages = 3;
    vi.clearAllMocks();
  });

  it("volta para a última página existente quando o total encolhe", async () => {
    const { rerender } = await abrirListaDeClientes();

    fireEvent.click(screen.getByRole("button", { name: /Próxima/ }));
    fireEvent.click(screen.getByRole("button", { name: /Próxima/ }));
    expect(rodape()).toBe("Página 3 de 3");

    // A base perde uma página inteira (remoções) e a tela recarrega.
    estado.totalPages = 2;
    const mod = await import("@/pages/ClientsPage");
    rerender(<mod.default />);

    expect(rodape()).toBe("Página 2 de 2");
    expect(screen.getByText("cliente-1")).toBeTruthy();
  });

  it("não mexe no índice enquanto ele está dentro da faixa", async () => {
    const { rerender } = await abrirListaDeClientes();

    fireEvent.click(screen.getByRole("button", { name: /Próxima/ }));
    expect(rodape()).toBe("Página 2 de 3");

    // Encolhe para exatamente 2 páginas: o índice 1 continua válido e ninguém
    // pode ser jogado de volta para a primeira página.
    estado.totalPages = 2;
    const mod = await import("@/pages/ClientsPage");
    rerender(<mod.default />);

    expect(rodape()).toBe("Página 2 de 2");
  });
});
