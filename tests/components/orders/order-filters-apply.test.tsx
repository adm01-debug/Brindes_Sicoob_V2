/**
 * FE-091 — o botao "Aplicar" do popover de filtros de pedido nao tinha
 * handler: os filtros ja aplicam ao mudar, mas o popover ficava aberto em
 * cima da lista. Agora ele confirma e fecha.
 */
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { OrderFilters } from "@/components/orders/OrderFilters";

describe("OrderFilters (FE-091)", () => {
  it("fecha o popover ao clicar em Aplicar", () => {
    render(<OrderFilters onFiltersChange={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /Filtros/ }));
    expect(screen.getByRole("button", { name: "Limpar" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Aplicar" }));
    expect(screen.queryByRole("button", { name: "Limpar" })).not.toBeInTheDocument();
  });

  it("mantem os filtros aplicados ao fechar", () => {
    const onChange = vi.fn();
    render(<OrderFilters onFiltersChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: /Filtros/ }));
    fireEvent.change(screen.getByPlaceholderText(/buscar/i), {
      target: { value: "acme" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar" }));

    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ search: "acme" }),
    );
  });
});