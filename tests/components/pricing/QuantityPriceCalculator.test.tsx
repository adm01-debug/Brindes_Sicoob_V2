/**
 * Render tests for QuantityPriceCalculator (863 lines)
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { HelmetProvider } from "react-helmet-async";
import { createTestQueryClient, renderWithProviders } from "../render-helpers";
import React from "react";

vi.mock("@/lib/external-rpc", () => ({
  invokeExternalRpc: vi.fn().mockResolvedValue({ data: null, error: null }),
}));

const mocks = vi.hoisted(() => ({
  useExternalProductSearch: vi.fn(),
  useCustomizationPricing: vi.fn(),
}));

vi.mock("@/hooks/useExternalSimulator", () => ({
  useExternalProductSearch: mocks.useExternalProductSearch,
}));

vi.mock("@/hooks/useTecnicasUnificadas", () => ({
  useCustomizationPricing: mocks.useCustomizationPricing,
}));

vi.mock("@/components/pricing/calculator/QuantityComparisonTable", () => ({
  QuantityComparisonTable: () => null,
}));

vi.mock("@/components/pricing/calculator/TechniqueMultiSelector", () => ({
  TechniqueMultiSelector: ({ onToggleTechnique }: { onToggleTechnique: (t: unknown, add: boolean) => void }) => (
    <button
      type="button"
      onClick={() =>
        onToggleTechnique(
          { id: "tec-1", techniqueId: "1", techniqueName: "Laser", techniqueCode: "LASER", componentName: "", locationName: "", locationCode: "", composedCode: "", maxWidth: null, maxHeight: null, maxArea: null, maxColors: null, isDefault: true },
          true,
        )
      }
    >
      Selecionar Laser
    </button>
  ),
}));

function DestinoCaptura({ onMontar }: { onMontar: (loc: { pathname: string; state: unknown }) => void }) {
  const location = useLocation();
  onMontar({ pathname: location.pathname, state: location.state });
  return null;
}

function produto(salePrice: number) {
  return {
    id: "produto-teste",
    name: "Caneca Personalizada",
    sku: "SKU-1",
    sale_price: salePrice,
    images: [],
    primary_image_url: null,
    supplier_reference: null,
    brand: null,
  };
}

async function renderizar() {
  const mod = await import("@/components/pricing/QuantityPriceCalculator");
  const Component = mod.QuantityPriceCalculator || mod.default;
  renderWithProviders(<Component />);
  await screen.findByRole("button", { name: /Caneca Personalizada/ });
}

describe("QuantityPriceCalculator", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useCustomizationPricing.mockReturnValue({ isLoading: false });
    mocks.useExternalProductSearch.mockReturnValue({ data: [], isLoading: false });
  });

  it("renders without crashing with no props", async () => {
    const { QuantityPriceCalculator } = await import("@/components/pricing/QuantityPriceCalculator");
    const Component = QuantityPriceCalculator || (await import("@/components/pricing/QuantityPriceCalculator")).default;
    if (Component) {
      renderWithProviders(<Component />);
    }
    expect(document.body).toBeTruthy();
  });

  it("renders with product base price", async () => {
    const mod = await import("@/components/pricing/QuantityPriceCalculator");
    const Component = mod.QuantityPriceCalculator || mod.default;
    if (Component) {
      renderWithProviders(
        <Component
          productBasePrice={25.50}
          productName="Caneta Personalizada"
        />
      );
    }
    expect(document.body).toBeTruthy();
  });

  it("bloqueia a simulação e explica quando o produto está sem preço de venda", async () => {
    mocks.useExternalProductSearch.mockReturnValue({ data: [produto(0)], isLoading: false });
    await renderizar();

    fireEvent.click(screen.getByRole("button", { name: /Caneca Personalizada/ }));

    expect(screen.getByText("Produto sem preço de venda no catálogo")).toBeTruthy();
    expect(screen.queryByText(/Selecione as Técnicas de Gravação/)).toBeNull();
    expect(screen.queryByRole("button", { name: /Criar Orçamento/ })).toBeNull();
  });

  it("envia a simula\u00e7\u00e3o no contrato simulationData consumido pelo construtor de or\u00e7amentos", async () => {
    mocks.useExternalProductSearch.mockReturnValue({ data: [produto(12.5)], isLoading: false });
    const { QuantityPriceCalculator } = await import("@/components/pricing/QuantityPriceCalculator");
    let destino: { pathname: string; state: unknown } | null = null;
    const queryClient = createTestQueryClient();
    const { container } = render(
      <HelmetProvider>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={["/"]}>
            <Routes>
              <Route path="/" element={<QuantityPriceCalculator />} />
              <Route path="/orcamentos" element={<DestinoCaptura onMontar={(loc) => { destino = loc; }} />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </HelmetProvider>,
    );
    await screen.findByRole("button", { name: /Caneca Personalizada/ });

    fireEvent.click(screen.getByRole("button", { name: /Caneca Personalizada/ }));
    fireEvent.click(screen.getByRole("button", { name: /Selecionar Laser/ }));
    const cta = Array.from(container.querySelectorAll("button")).find((b) => /Criar Or/.test(b.textContent ?? ""));
    expect(cta).toBeTruthy();
    fireEvent.click(cta!);

    await waitFor(() => expect(destino).not.toBeNull());
    expect(destino!.pathname).toBe("/orcamentos");
    expect(destino!.state).toMatchObject({
      fromSimulator: true,
      simulationData: { product: expect.objectContaining({ id: "produto-teste" }) },
    });
  });

  it("mantém a simulação quando o produto tem preço de venda válido", async () => {
    mocks.useExternalProductSearch.mockReturnValue({ data: [produto(12.5)], isLoading: false });
    await renderizar();

    fireEvent.click(screen.getByRole("button", { name: /Caneca Personalizada/ }));

    expect(screen.queryByText("Produto sem preço de venda no catálogo")).toBeNull();
    expect(screen.getByText(/Selecione as Técnicas de Gravação/)).toBeTruthy();
  });
});
