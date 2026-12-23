
import { type QuoteItem } from "@/hooks/quotes/useQuotes";

export const calculateItemPersonalizationTotal = (item: QuoteItem) => {
  return (item.personalizations || []).reduce((sum, p) => sum + (p.total_cost || 0), 0);
};

export const calculateItemPersonalizationCost = (item: QuoteItem) => {
  // Assume personalização tem um custo base. Se não houver cost explícito, usamos o total_cost como custo
  // mas idealmente personalizações têm unit_cost + setup_cost.
  return (item.personalizations || []).reduce((sum, p) => {
    const unitCost = p.unit_cost || 0;
    const setupCost = p.setup_cost || 0;
    const qty = p.personalized_quantity || item.quantity;
    return sum + (unitCost * qty) + setupCost;
  }, 0);
};

const itemQuantity = (item: QuoteItem) => Math.max(0, item.quantity || 0);
const roundCents = (value: number) => Math.round(value * 100) / 100;

export const calculateItemTotal = (item: QuoteItem) => {
  return itemQuantity(item) * item.unit_price + calculateItemPersonalizationTotal(item);
};

/** Custo conhecido do item: sem `unit_cost` cadastrado o custo do produto é zero, nunca estimado. */
export const calculateItemCost = (item: QuoteItem) => {
  const productCost = (item.unit_cost || 0) * itemQuantity(item);
  return productCost + calculateItemPersonalizationCost(item);
};

/** Só há margem a exibir quando todo item tem custo real cadastrado. */
export const quoteHasKnownCost = (items: QuoteItem[]) =>
  items.length > 0 && items.every((item) => (item.unit_cost || 0) > 0);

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

  const markup = Math.min(50, Math.max(0, negotiationMarkup || 0));

  const subtotal = markup > 0 ? roundCents(realSubtotal * (1 + markup / 100)) : realSubtotal;

  // Mesmos limites de `save_quote_atomic`: desconto nunca negativo, percentual
  // em 0..100 e desconto em reais nunca maior que o subtotal.
  const requestedDiscount = Math.max(0, discountValue || 0);
  const discountAmount = roundCents(
    discountType === "percent"
      ? subtotal * (Math.min(100, requestedDiscount) / 100)
      : Math.min(requestedDiscount, subtotal),
  );

  const shippingValue = (shippingType === "fob" || shippingType === "fob_pre") ? Math.max(0, shippingCost) : 0;
  const total = roundCents(Math.max(0, subtotal - discountAmount + shippingValue));

  // Desconto REAL (sobre subtotal real) — usado para alçada
  const realDiscountPercent = realSubtotal <= 0 
    ? 0 
    : Math.round(((realSubtotal - (subtotal - discountAmount)) / realSubtotal) * 10000) / 100;

  // Margem (Lucro / Total): sem custo cadastrado não há margem — devolve null
  // em vez dos 30% que o antigo custo estimado de 70% do preço fabricava.
  const profit = hasCost ? roundCents(total - totalCost) : null;
  const marginPercent = profit !== null && total > 0 ? (profit / total) * 100 : null;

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
