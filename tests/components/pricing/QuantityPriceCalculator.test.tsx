/**
 * Render tests for QuantityPriceCalculator (863 lines)
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { renderWithProviders } from "../render-helpers";
import React from "react";

vi.mock("@/lib/external-rpc", () => ({
  invokeExternalRpc: vi.fn().mockResolvedValue({ data: null, error: null }),
}));

const mocks = vi.hoisted(() => ({
  useExternalProductSearch: vi.fn(),
  useCustomizationPricing: vi.fn(),
  navigate: vi.fn(),
}));

vi.mock("react-router-dom", async () => {
  const real = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...real, useNavigate: () => mocks.navigate };
});

vi.mock("@/hooks/useExternalSimulator", () => ({
  useExternalProductSearch: mocks.useExternalProductSearch,
}));

vi.mock("@/hooks/useTecnicasUnificadas", () => ({
  useCustomizationPricing: mocks.useCustomizationPricing,
}));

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

  it("mantém a simulação quando o produto tem preço de venda válido", async () => {
    mocks.useExternalProductSearch.mockReturnValue({ data: [produto(12.5)], isLoading: false });
    await renderizar();

    fireEvent.click(screen.getByRole("button", { name: /Caneca Personalizada/ }));

    expect(screen.queryByText("Produto sem preço de venda no catálogo")).toBeNull();
    expect(screen.getByText(/Selecione as Técnicas de Gravação/)).toBeTruthy();
  });
});

vi.mock("@/components/pricing/calculator/TechniqueMultiSelector", () => ({
  TechniqueMultiSelector: ({ onToggleTechnique }: { onToggleTechnique: (t: unknown, add: boolean) => void }) => (
    <button
      type="button"
      onClick={() => onToggleTechnique(
        {
          id: "tec-1",
          techniqueId: "t1",
          techniqueName: "Serigrafia",
          techniqueCode: "SER",
          componentName: "Corpo",
          locationName: "Frontal",
          locationCode: "FR",
          composedCode: "SER-FR",
          maxWidth: 10,
          maxHeight: 10,
          maxArea: null,
          maxColors: 4,
          isCurved: false,
          isPrimary: true,
        },
        true,
      )}
    >
      Escolher técnica de teste
    </button>
  ),
}));

describe("FE-087 — pré-carga do orçamento a partir da simulação", () => {
  it("navega para /orcamentos/novo no contrato simulationData, não para a lista", async () => {
    mocks.useExternalProductSearch.mockReturnValue({ data: [produto(12.5)], isLoading: false });
    mocks.useCustomizationPricing.mockReturnValue({
      isLoading: false,
      calculatePrice: () => null,
      getTiers: () => [],
      standardQuantities: [250, 500],
      techniques: [],
    });

    const mod = await import("@/components/pricing/QuantityPriceCalculator");
    const Component = mod.QuantityPriceCalculator || mod.default;
    renderWithProviders(<Component />);

    fireEvent.click(await screen.findByRole("button", { name: /Caneca Personalizada/ }));
    fireEvent.click(screen.getByRole("button", { name: "Escolher técnica de teste" }));

    fireEvent.click(screen.getByRole("button", { name: /Criar Orçamento a partir desta Simulação/ }));

    expect(mocks.navigate).toHaveBeenCalledWith(
      "/orcamentos/novo",
      expect.objectContaining({
        state: {
          fromSimulator: true,
          simulationData: {
            product: expect.objectContaining({ id: "produto-teste", sku: "SKU-1", name: "Caneca Personalizada" }),
            quantity: 250,
            personalizations: [{
              technique: { id: "tec-1", name: "Serigrafia" },
              specs: {
                colors: expect.any(Number),
                locationName: "Frontal",
                locationCode: "FR",
                composedCode: "SER-FR",
                techniqueCode: "SER",
              },
            }],
          },
        },
      }),
    );
    expect(mocks.navigate).not.toHaveBeenCalledWith("/orcamentos", expect.anything());
  });

  it("envia setup, manuseio, unitário e total da técnica no pricing do simulationData", async () => {
    mocks.useExternalProductSearch.mockReturnValue({ data: [produto(12.5)], isLoading: false });
    mocks.useCustomizationPricing.mockReturnValue({
      isLoading: false,
      calculatePrice: () => ({
        technique: "Serigrafia",
        techniqueCode: "SER",
        quantity: 250,
        unitPrice: 0.5,
        totalPrice: 125,
        setupPrice: 12,
        handlingPrice: 35,
        grandTotal: 172,
        slaDays: 5,
        maxColors: 4,
        maxArea: { width: 10, height: 10 },
      }),
      getTiers: () => [],
      standardQuantities: [250, 500],
      techniques: [],
    });

    const mod = await import("@/components/pricing/QuantityPriceCalculator");
    const Component = mod.QuantityPriceCalculator || mod.default;
    renderWithProviders(<Component />);

    fireEvent.click(await screen.findByRole("button", { name: /Caneca Personalizada/ }));
    fireEvent.click(screen.getByRole("button", { name: "Escolher técnica de teste" }));
    fireEvent.click(screen.getByRole("button", { name: /Criar Orçamento a partir desta Simulação/ }));

    expect(mocks.navigate).toHaveBeenCalledWith(
      "/orcamentos/novo",
      expect.objectContaining({
        state: expect.objectContaining({
          simulationData: expect.objectContaining({
            personalizations: [expect.objectContaining({
              pricing: {
                setupPrice: 12,
                handlingPrice: 35,
                unitPrice: 0.5,
                totalPrice: 172,
              },
            })],
          }),
        }),
      }),
    );
  });
});
