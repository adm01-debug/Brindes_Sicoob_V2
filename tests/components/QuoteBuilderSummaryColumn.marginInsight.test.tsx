// @vitest-environment jsdom
// FE-082: o insight de margem vs. histórico do vendedor estava implementado em
// `MarginInsightBadge` e nunca era renderizado — zero importadores.
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QuoteBuilderSummaryColumn } from "@/components/quotes/QuoteBuilderSummaryColumn";
import type { QuoteItem } from "@/hooks/quotes/useQuotes";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isGerentePa: false, user: { id: "vendedor-1" } }) }));

// Mediana histórica do vendedor: 32%. Orçamento atual: 45% => +13.0pp.
vi.mock("@tanstack/react-query", async (original) => {
  const real = await original<typeof import("@tanstack/react-query")>();
  return { ...real, useQuery: () => ({ data: 32 }) };
});

const item = {
  product_id: "produto-1",
  product_name: "Caneca Sicoob",
  product_sku: "CAN-1",
  quantity: 10,
  unit_price: 12,
  price_updated_at: new Date().toISOString(),
  price_freshness_threshold_days: 60,
  kit_group_id: null,
  kit_name: null,
  personalizations: [],
} as QuoteItem;

const handlers = {
  setActiveItemIndex: vi.fn(),
  removeItem: vi.fn(),
  setDiscountType: vi.fn(),
  setDiscountValue: vi.fn(),
  onSave: vi.fn(),
  setNegotiationMarkup: vi.fn(),
  confirmItemPrice: vi.fn(),
  confirmAllStalePrices: vi.fn(),
  onToggleSelection: vi.fn(),
  onGroupItems: vi.fn(),
  onUngroup: vi.fn(),
  onClearSelection: vi.fn(),
};

function montar(overrides: Record<string, unknown> = {}) {
  return render(
    <TooltipProvider>
      <QuoteBuilderSummaryColumn
        items={[item]}
        activeItemIndex={null}
        discountType="percent"
        discountValue={5}
        discountAmount={6}
        total={114}
        isFormValid
        isDraftValid
        validationErrors={[]}
        quotesLoading={false}
        isEditMode
        formatCurrency={(value) => `R$ ${value}`}
        calculateItemPersonalizationTotal={() => 0}
        calculateItemTotal={() => 120}
        negotiationMarkup={0}
        realSubtotal={120}
        realDiscountPercent={5}
        marginPercent={45}
        selectedIndexes={new Set<number>()}
        {...handlers}
        {...overrides}
      />
    </TooltipProvider>,
  );
}

describe("QuoteBuilderSummaryColumn — insight de margem (FE-082)", () => {
  it("mostra o desvio contra a mediana do vendedor quando a margem está saudável", () => {
    montar();
    expect(screen.getByText(/\+13\.0pp vs mediana/i)).toBeTruthy();
  });

  it("não duplica o aviso quando a margem baixa já está sinalizada", () => {
    montar({ marginPercent: 12 });
    expect(screen.queryByText(/vs mediana/i)).toBeNull();
    expect(screen.getByText(/Margem atual: 12\.0%/i)).toBeTruthy();
  });

  it("com markup de negociação mostra o desconto que o cliente vê, não a margem", () => {
    montar({ negotiationMarkup: 10, discountValue: 5, realDiscountPercent: -4.5 });
    expect(screen.getByText(/Aparente 5\.0% · Real -4\.5%/i)).toBeTruthy();
  });

  it("sem margem calculada não renderiza insight", () => {
    montar({ marginPercent: null });
    expect(screen.queryByText(/vs mediana/i)).toBeNull();
  });
});
