import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { renderWithProviders } from "../render-helpers";
import { QuoteAIRecommendationsDialog } from "@/components/quotes/QuoteAIRecommendationsDialog";
import { useAIRecommendations } from "@/hooks/useAIRecommendations";

const mockFetchRecommendations = vi.fn();

const baseHookState = {
  data: null,
  recommendations: [],
  insights: "",
  isLoading: false,
  error: null,
  isFallback: false,
  fetchRecommendations: mockFetchRecommendations,
  reset: vi.fn(),
  clearCache: vi.fn(),
};

const produtosDoOrcamento = [
  { id: "q-1", name: "Caneca Porcelana", price: 24.9, category_name: "Canecas", materials: ["porcelana"] },
  { id: "q-2", name: "Camiseta Polo", price: 59.5, category_name: "Vestuário" },
];

vi.mock("@/hooks/useAIRecommendations", () => ({
  useAIRecommendations: vi.fn(),
}));

describe("QuoteAIRecommendationsDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAIRecommendations).mockReturnValue({ ...baseHookState });
  });

  it("não monta o painel quando está fechado", () => {
    renderWithProviders(
      <QuoteAIRecommendationsDialog open={false} onOpenChange={vi.fn()} products={produtosDoOrcamento} onProductClick={vi.fn()} />,
    );

    expect(screen.queryByText("Sugestões de IA para este orçamento")).not.toBeInTheDocument();
  });

  it("converte os produtos do orçamento para o formato do painel", () => {
    renderWithProviders(
      <QuoteAIRecommendationsDialog open onOpenChange={vi.fn()} products={produtosDoOrcamento} clienteNome="Sicoob Central" onProductClick={vi.fn()} />,
    );

    expect(screen.getByText("2 produtos disponíveis")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Gerar recomendações" }));

    expect(mockFetchRecommendations).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Sicoob Central" }),
      [
        {
          id: "q-1",
          name: "Caneca Porcelana",
          category: "Canecas",
          description: undefined,
          priceRange: "R$ 24.90",
          tags: ["porcelana"],
        },
        {
          id: "q-2",
          name: "Camiseta Polo",
          category: "Vestuário",
          description: undefined,
          priceRange: "R$ 59.50",
          tags: undefined,
        },
      ],
    );
  });

  it("mantém a geração desabilitada sem cliente identificado", () => {
    renderWithProviders(
      <QuoteAIRecommendationsDialog open onOpenChange={vi.fn()} products={produtosDoOrcamento} onProductClick={vi.fn()} />,
    );

    expect(screen.getByRole("button", { name: "Gerar recomendações" })).toBeDisabled();
  });

  it("devolve o produto escolhido ao orçamento e fecha o diálogo", () => {
    const onOpenChange = vi.fn();
    const onProductClick = vi.fn();
    vi.mocked(useAIRecommendations).mockReturnValue({
      ...baseHookState,
      data: { recommendations: [], insights: "" },
      recommendations: [{ productId: "q-2", score: 0.88, reason: "Aderente ao perfil" }],
    });

    renderWithProviders(
      <QuoteAIRecommendationsDialog open onOpenChange={onOpenChange} products={produtosDoOrcamento} clienteNome="Sicoob" onProductClick={onProductClick} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Ver produto Camiseta Polo" }));

    expect(onProductClick).toHaveBeenCalledWith("q-2");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
