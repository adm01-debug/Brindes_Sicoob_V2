/**
 * Critérios verificáveis exibidos nos cards de recomendação (PLB-06). Substituem
 * o percentual do modelo, que não tem base de cálculo que o usuário possa conferir.
 */

/** Variação máxima de preço, para mais ou para menos, em relação ao produto de referência. */
export const PRICE_BAND = 0.2;

export interface CriteriaProduct {
  id: string;
  sku?: string | null;
  price?: number | null;
  category_id?: string | null;
}

export interface CriteriaContext {
  reference?: CriteriaProduct;
  purchasedIds: ReadonlySet<string>;
  purchasedSkus: ReadonlySet<string>;
}

export interface RecommendationCriterion {
  key: "recompra" | "preco" | "categoria";
  label: string;
}

function wasPurchased(product: CriteriaProduct, context: CriteriaContext): boolean {
  if (context.purchasedIds.has(product.id)) return true;
  return Boolean(product.sku) && context.purchasedSkus.has(product.sku as string);
}

function inPriceBand(price?: number | null, reference?: number | null): boolean {
  if (!price || !reference) return false;
  // Folga de meio centavo para o limite exato não cair por arredondamento binário.
  return Math.abs(price - reference) <= reference * PRICE_BAND + 0.005;
}

function sameCategory(category?: string | null, reference?: string | null): boolean {
  // "0" é o preenchimento do mapper do catálogo para produto sem categoria.
  return Boolean(category) && category !== "0" && category === reference;
}

export function recommendationCriteria(product: CriteriaProduct, context: CriteriaContext): RecommendationCriterion[] {
  const criteria: RecommendationCriterion[] = [];
  if (wasPurchased(product, context)) criteria.push({ key: "recompra", label: "Recompra" });
  if (inPriceBand(product.price, context.reference?.price)) criteria.push({ key: "preco", label: "Preço similar" });
  if (sameCategory(product.category_id, context.reference?.category_id)) criteria.push({ key: "categoria", label: "Mesma categoria" });
  return criteria;
}
