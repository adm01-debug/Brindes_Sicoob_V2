import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QuotesViewSwitcher } from "@/components/quotes/QuotesViewSwitcher";

function LocationProbe() {
  const location = useLocation();
  return <span data-testid="location">{location.pathname}</span>;
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <TooltipProvider>
        <QuotesViewSwitcher />
        <Routes>
          <Route path="*" element={<LocationProbe />} />
        </Routes>
      </TooltipProvider>
    </MemoryRouter>,
  );
}

describe("QuotesViewSwitcher", () => {
  it("oferece as três visões do módulo de orçamentos", () => {
    renderAt("/orcamentos");
    expect(screen.getByRole("button", { name: /Lista/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Quadro/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Painel/ })).toBeInTheDocument();
  });

  it("marca a visão aberta e navega para as outras", () => {
    renderAt("/orcamentos");
    expect(screen.getByRole("button", { name: /Lista/ })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: /Quadro/ })).not.toHaveAttribute("aria-current");

    fireEvent.click(screen.getByRole("button", { name: /Quadro/ }));
    expect(screen.getByTestId("location")).toHaveTextContent("/orcamentos/kanban");

    fireEvent.click(screen.getByRole("button", { name: /Painel/ }));
    expect(screen.getByTestId("location")).toHaveTextContent("/orcamentos/dashboard");
  });

  it("não navega ao clicar na visão já aberta", () => {
    renderAt("/orcamentos/dashboard");
    expect(screen.getByRole("button", { name: /Painel/ })).toHaveAttribute("aria-current", "page");
    fireEvent.click(screen.getByRole("button", { name: /Painel/ }));
    expect(screen.getByTestId("location")).toHaveTextContent("/orcamentos/dashboard");
  });
});
