import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { QuoteApprovalCard } from "@/components/quotes/QuoteApprovalCard";

const baseProps = {
  quoteNumber: "ORC-2026-0042",
  clientName: "Cooperativa X",
  total: 1500,
  status: "responded",
  isResponded: true,
};

describe("QuoteApprovalCard — EDG-29", () => {
  it("mostra a observação registrada pelo cliente quando o link já foi respondido", () => {
    render(
      <QuoteApprovalCard
        {...baseProps}
        response="rejected"
        responseNotes="Quantidade acima do necessário; precisamos de 300 unidades."
      />,
    );

    expect(screen.getByLabelText("Sua resposta")).toBeInTheDocument();
    expect(screen.getByText(/recusado/)).toBeInTheDocument();
    expect(screen.getByText("Quantidade acima do necessário; precisamos de 300 unidades.")).toBeInTheDocument();
  });

  it("mostra o contato do vendedor com e-mail e telefone clicáveis", () => {
    render(
      <QuoteApprovalCard
        {...baseProps}
        seller={{ name: "Ana Souza", email: "vendedor@pa.coop.br", phone: "(11) 99999-0000" }}
      />,
    );

    expect(screen.getByLabelText("Contato do vendedor")).toBeInTheDocument();
    expect(screen.getByText("Ana Souza")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "vendedor@pa.coop.br" })).toHaveAttribute("href", "mailto:vendedor@pa.coop.br");
    expect(screen.getByRole("link", { name: "(11) 99999-0000" })).toHaveAttribute("href", "tel:11999990000");
  });

  it("não inventa bloco de vendedor quando a projeção não traz contato", () => {
    render(<QuoteApprovalCard {...baseProps} seller={null} />);

    expect(screen.queryByLabelText("Contato do vendedor")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Sua resposta")).not.toBeInTheDocument();
  });
});
