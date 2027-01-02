// Tipo vindo do módulo de tipos puro: `quoteHelpers` passou a importar estes
// clamps e `useQuotes` fecharia um ciclo de módulos.
import type { Quote, QuoteItem } from "@/hooks/quotes/quoteTypes";

export const roundCents = (value: number) => Math.round(value * 100) / 100;

/** Quantidade nunca negativa — mesmo piso que a RPC `save_quote_atomic` impõe. */
export const clampQuantity = (quantity: number | null | undefined) => Math.max(0, quantity || 0);

const itemQuantity = (item: QuoteItem) => clampQuantity(item.quantity);

export const calculateItemPersonalizationTotal = (item: QuoteItem) => {
  return (item.personalizations || []).reduce((sum, p) => sum + (p.total_cost || 0), 0);
};

export const calculateItemPersonalizationCost = (item: QuoteItem) => {
  // Assume personalização tem um custo base. Se não houver cost explícito, usamos o total_cost como custo
  // mas idealmente personalizações têm unit_cost + setup_cost.
  return (item.personalizations || []).reduce((sum, p) => {
    const unitCost = p.unit_cost || 0;
    const setupCost = p.setup_cost || 0;
    // Mesma quantidade clampada de `calculateItemTotal`: receita e custo do
    // item não podem partir de quantidades diferentes.
    const qty = clampQuantity(p.personalized_quantity || item.quantity);
    return sum + (unitCost * qty) + setupCost;
  }, 0);
};

export const calculateItemTotal = (item: QuoteItem) => {
  return itemQuantity(item) * item.unit_price + calculateItemPersonalizationTotal(item);
};

/** Custo conhecido do item: sem `unit_cost` cadastrado o custo do produto é zero, nunca estimado. */
export const calculateItemCost = (item: QuoteItem) => {
  const productCost = (item.unit_cost || 0) * itemQuantity(item);
  return productCost + calculateItemPersonalizationCost(item);
};

/**
 * Só há margem a exibir quando TODO item tem custo real cadastrado. Com um item
 * sem custo a margem do orçamento inteiro sairia superestimada — aquele item
 * entraria como se não custasse nada —, que é exatamente o número inventado que
 * esta correção remove. Margem parcial engana mais do que margem ausente.
 */
export const quoteHasKnownCost = (items: Array<{ unit_cost?: number | null }>) =>
  items.length > 0 && items.every((item) => (item.unit_cost || 0) > 0);

/**
 * Custo de um orçamento gravado, para as telas de margem. `null` = desconhecido:
 * o banco grava 0 no item sem custo, então `total_cost` seria só uma parte.
 */
export const savedQuoteCost = (quote: Pick<Quote, "total_cost" | "quote_items">) =>
  quote.quote_items && !quoteHasKnownCost(quote.quote_items) ? null : quote.total_cost || null;

/** Markup de negociação em 0..50, como `save_quote_atomic` exige. */
export const clampMarkup = (markup: number | null | undefined) =>
  Math.min(50, Math.max(0, markup || 0));

/** Percentual de desconto em 0..100, como `save_quote_atomic` exige. */
export const clampDiscountPercent = (percent: number | null | undefined) =>
  Math.min(100, Math.max(0, percent || 0));

/**
 * Desconto em reais efetivamente aplicado: nunca negativo e nunca maior que o
 * subtotal — os mesmos limites que `save_quote_atomic` impõe no servidor.
 */
export const clampDiscountAmount = (
  subtotal: number,
  discountType: "percent" | "amount" | string,
  discountValue: number | null | undefined,
) =>
  roundCents(
    discountType === "percent"
      ? subtotal * (clampDiscountPercent(discountValue) / 100)
      : Math.min(Math.max(0, discountValue || 0), subtotal),
  );

/** Frete que entra no total: só FOB e FOB pré-pago, e nunca negativo. */
export const clampShippingCost = (
  shippingType: string | null | undefined,
  shippingCost: number | null | undefined,
) => (shippingType === "fob" || shippingType === "fob_pre" ? Math.max(0, shippingCost || 0) : 0);

/**
 * Lucro e margem sobre a receita líquida: o frete repassado ao cliente entra no
 * total, mas não é ganho — mesma base do detalhe (`QuoteTotalsSummary`). Sem
 * custo cadastrado não há margem — devolve null em vez dos 30% que o antigo
 * custo estimado de 70% do preço fabricava.
 */
const profitAndMargin = (netRevenue: number, totalCost: number, hasCost: boolean) => {
  if (!hasCost) return { profit: null, marginPercent: null };
  const profit = roundCents(netRevenue - totalCost);
  return { profit, marginPercent: netRevenue > 0 ? (profit / netRevenue) * 100 : null };
};

/** Margem (%) de um orçamento gravado, na mesma régua do editor. `null` = custo desconhecido. */
export const savedQuoteMargin = (
  quote: Pick<Quote, "total" | "total_cost" | "quote_items" | "shipping_type" | "shipping_cost">,
) => {
  const cost = savedQuoteCost(quote);
  const freight = clampShippingCost(quote.shipping_type, quote.shipping_cost);
  return profitAndMargin((quote.total || 0) - freight, cost ?? 0, cost !== null).marginPercent;
};

interface QuoteTotalsInput {
  items: QuoteItem[];
  negotiationMarkup: number;
  discountType: "percent" | "amount" | string;
  discountValue: number;
  shippingCost?: number;
  shippingType?: string;
}

export const calculateQuoteTotals = ({
  items,
  negotiationMarkup,
  discountType,
  discountValue,
  shippingCost = 0,
  shippingType = "cif",
}: QuoteTotalsInput) => {
  const realSubtotal = roundCents(items.reduce((sum, item) => sum + calculateItemTotal(item), 0));
  const totalCost = roundCents(items.reduce((sum, item) => sum + calculateItemCost(item), 0));
  const hasCost = quoteHasKnownCost(items);

  const markup = clampMarkup(negotiationMarkup);

  const subtotal = markup > 0 ? roundCents(realSubtotal * (1 + markup / 100)) : realSubtotal;

  const discountAmount = clampDiscountAmount(subtotal, discountType, discountValue);

  const freight = clampShippingCost(shippingType, shippingCost);
  const total = roundCents(Math.max(0, subtotal - discountAmount + freight));

  // Desconto REAL (sobre subtotal real) — usado para alçada
  const realDiscountPercent = realSubtotal <= 0 
    ? 0 
    : Math.round(((realSubtotal - (subtotal - discountAmount)) / realSubtotal) * 10000) / 100;

  const { profit, marginPercent } = profitAndMargin(total - freight, totalCost, hasCost);

  return {
    realSubtotal,
    markup,
    subtotal,
    discountAmount,
    total,
    realDiscountPercent,
    totalCost,
    hasCost,
    profit,
    marginPercent
  };
};

export const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
};
