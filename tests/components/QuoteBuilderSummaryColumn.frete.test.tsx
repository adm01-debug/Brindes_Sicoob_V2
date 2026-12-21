// @vitest-environment jsdom
// PLB-09: `calculateQuoteTotals` soma o frete FOB ao total (quoteHelpers.ts), mas o painel
// do vendedor passava `shippingCost={0}` ao `QuoteSummary`. Como a linha de frete só aparece
// com valor > 0, o vendedor via "subtotal - desconto = total" que não fechava.
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QuoteBuilderSummaryColumn } from "@/components/quotes/QuoteBuilderSummaryColumn";
import { quoteShippingCost } from "@/hooks/quotes/quoteHelpers";
import type { QuoteItem } from "@/hooks/quotes/useQuotes";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isGerentePa: false, user: { id: "vendedor-1" } }) }));
vi.mock("@tanstack/react-query", async (original) => {
  const real = await original<typeof import("@tanstack/react-query")>();
  return { ...real, useQuery: () => ({ data: undefined }) };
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

/** Subtotal 120, desconto 5% = 6, frete FOB 30 => total 144. */
function montar(overrides: Record<string, unknown> = {}) {
  return render(
    <TooltipProvider>
      <QuoteBuilderSummaryColumn
        items={[item]}
        activeItemIndex={null}
        discountType="percent"
        discountValue={5}
        discountAmount={6}
        total={144}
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
        selectedIndexes={new Set<number>()}
        {...handlers}
        {...overrides}
      />
    </TooltipProvider>,
  );
}

/** Intl pt-BR usa espaço estreito sem quebra entre "R$" e o número. */
function temValor(rotulo: string, valor: string) {
  const label = screen.getByText(rotulo);
  const linha = label.closest("div");
  return (linha?.textContent ?? "").replace(/\s/g, " ").includes(valor);
}

describe("QuoteBuilderSummaryColumn — frete no resumo (PLB-09)", () => {
  it("mostra a linha de frete com o valor que entrou no total", () => {
    montar({ shippingCost: 30 });
    expect(screen.getByText("Frete")).toBeTruthy();
    expect(temValor("Frete", "30,00")).toBe(true);
  });

  it("mantém o subtotal sem o frete, para o resumo fechar", () => {
    montar({ shippingCost: 30 });
    expect(temValor("Subtotal", "120,00")).toBe(true);
  });

  it("não inventa frete quando o tipo não cobra à parte", () => {
    montar({ total: 114, shippingCost: 0 });
    expect(screen.queryByText("Frete")).toBeNull();
  });

  it("sem a prop de frete o painel segue sem a linha (compatibilidade)", () => {
    montar({ total: 114 });
    expect(screen.queryByText("Frete")).toBeNull();
  });

  it("subtotal do fallback desconta o frete quando não há subtotal real", () => {
    montar({ realSubtotal: 0, discountAmount: 0, total: 30, shippingCost: 30 });
    expect(temValor("Subtotal", "0,00")).toBe(true);
  });
});

describe("quoteShippingCost — fonte única do frete cobrado (PLB-09)", () => {
  it("cobra apenas FOB e FOB pré-pago", () => {
    expect(quoteShippingCost({ shipping_type: "fob", shipping_cost: 30 })).toBe(30);
    expect(quoteShippingCost({ shipping_type: "fob_pre", shipping_cost: 30 })).toBe(30);
    expect(quoteShippingCost({ shipping_type: "cif", shipping_cost: 30 })).toBe(0);
    expect(quoteShippingCost({ shipping_cost: 30 })).toBe(0);
  });
});

describe("catraca: o painel não pode voltar a zerar o frete (PLB-09)", () => {
  it("QuoteBuilderSummaryColumn não passa shippingCost fixo em zero", () => {
    const fonte = readFileSync("src/components/quotes/QuoteBuilderSummaryColumn.tsx", "utf8");
    expect(fonte).not.toMatch(/shippingCost=\{0\}/);
  });

  it("QuoteBuilderPage calcula o frete pelo helper canônico", () => {
    const fonte = readFileSync("src/pages/QuoteBuilderPage.tsx", "utf8");
    expect(fonte).toMatch(/shippingCost=\{quoteShippingCost\(/);
  });
});
