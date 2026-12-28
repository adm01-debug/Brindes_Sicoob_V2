/**
 * useKitStockForecast — calcula uma data segura de fechamento do kit a partir
 * do estoque atual e das entradas futuras realmente cadastradas por variante.
 */
import { useQuery } from '@tanstack/react-query';
import { invokeExternalDb } from '@/lib/external-db';
import type { KitItem } from '@/lib/kit-builder';

export interface KitStockForecast {
  idealClosingDate: string | null;
  bufferDays: number;
  itemsAtRisk: Array<{
    itemId: string;
    itemName: string;
    deficit: number;
    nextEntryDate: string | null;
    nextEntryQty: number;
    coveredByForecast: boolean;
  }>;
  ready: boolean;
  hasCompleteReplenishmentForecast: boolean;
  /** PLA-T065: o que ainda não dá para afirmar sobre a data. Vazio = data confiável. */
  incertezas: string[];
}

/**
 * PLA-T065: o buffer é política do negócio, não constante de código. O padrão
 * continua 3 dias; quem chamar pode endurecer (peça importada) ou afrouxar.
 */
export interface KitStockForecastOptions {
  bufferDays?: number;
  /** Tolerância, em dias, para declarar a data "incerta" quando o item não tem reposição prevista. */
  incertezaDias?: number;
}

export interface ForecastProduct { id: string; stock_quantity: number | null }
export interface ForecastVariant { id: string; product_id: string; stock_quantity: number | null }
export interface ForecastSupplierSource {
  variant_id: string;
  next_quantity_1: number | null;
  next_date_1: string | null;
  next_quantity_2: number | null;
  next_date_2: string | null;
  next_quantity_3: number | null;
  next_date_3: string | null;
}

export function kitStockForecastQueryKey(items: KitItem[], kitQuantity: number): readonly string[] {
  const itemSignature = items
    .map((item) => `${item.id}:${item.selectedVariantId ?? "produto"}:${item.quantity}`)
    .sort((left, right) => left.localeCompare(right))
    .join("|");
  return ['kit-stock-forecast', itemSignature, String(kitQuantity)];
}

const BUFFER_DAYS_PADRAO = 3;
const INCERTEZA_DIAS_PADRAO = 7;

function diasValidos(valor: number | undefined, padrao: number): number {
  if (typeof valor !== 'number' || !Number.isFinite(valor) || valor < 0) return padrao;
  return Math.round(valor);
}

interface Requirement {
  itemId: string;
  itemName: string;
  productId: string;
  variantId?: string;
  required: number;
}

interface ForecastData {
  products: ForecastProduct[];
  variants: ForecastVariant[];
  sources: ForecastSupplierSource[];
}

interface SupplyEntry { date: string; quantity: number }

interface ForecastIndexes {
  productsById: Map<string, ForecastProduct>;
  variantsById: Map<string, ForecastVariant>;
  variantsByProduct: Map<string, ForecastVariant[]>;
  sourcesByVariant: Map<string, ForecastSupplierSource[]>;
}

interface RiskCalculation {
  item: KitStockForecast['itemsAtRisk'][number];
  coverageDate: string | null;
}

function nonNegativeNumber(value: unknown): number {
  const numberValue = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(numberValue) && numberValue > 0 ? numberValue : 0;
}

function isIsoDate(value: string | null): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value));
}

function addDays(date: string, days: number): string {
  const parsed = new Date(`${date}T00:00:00.000Z`);
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
}

/** Entradas com data anterior a hoje já deveriam ter chegado: não podem cobrir deficit futuro. */
function sourceEntries(source: ForecastSupplierSource, hoje: string): SupplyEntry[] {
  const pairs = [
    [source.next_date_1, source.next_quantity_1],
    [source.next_date_2, source.next_quantity_2],
    [source.next_date_3, source.next_quantity_3],
  ] as const;

  return pairs.flatMap(([date, quantity]) => isIsoDate(date) && date >= hoje && nonNegativeNumber(quantity) > 0
    ? [{ date, quantity: nonNegativeNumber(quantity) }]
    : []);
}

function hojeIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function aggregateEntries(entries: SupplyEntry[]): SupplyEntry[] {
  const quantitiesByDate = new Map<string, number>();
  for (const entry of entries) {
    quantitiesByDate.set(entry.date, (quantitiesByDate.get(entry.date) ?? 0) + entry.quantity);
  }
  return [...quantitiesByDate.entries()]
    .map(([date, quantity]) => ({ date, quantity }))
    .sort((left, right) => left.date.localeCompare(right.date));
}

function buildRequirements(items: KitItem[], kitQuantity: number): Requirement[] {
  const requirements = new Map<string, Requirement>();
  for (const item of items) {
    const variantId = item.selectedVariantId;
    const key = variantId ? `variant:${variantId}` : `product:${item.id}`;
    const previous = requirements.get(key);
    if (previous) {
      previous.required += nonNegativeNumber(item.quantity) * nonNegativeNumber(kitQuantity);
      continue;
    }
    requirements.set(key, {
      itemId: item.id,
      itemName: item.name,
      productId: item.id,
      variantId,
      required: nonNegativeNumber(item.quantity) * nonNegativeNumber(kitQuantity),
    });
  }
  return [...requirements.values()];
}

function groupBy<T>(items: T[], keyFor: (item: T) => string): Map<string, T[]> {
  const grouped = new Map<string, T[]>();
  for (const item of items) {
    const key = keyFor(item);
    grouped.set(key, [...(grouped.get(key) ?? []), item]);
  }
  return grouped;
}

function createIndexes({ products, variants, sources }: ForecastData): ForecastIndexes {
  return {
    productsById: new Map(products.map((product) => [product.id, product])),
    variantsById: new Map(variants.map((variant) => [variant.id, variant])),
    variantsByProduct: groupBy(variants, (variant) => variant.product_id),
    sourcesByVariant: groupBy(sources, (source) => source.variant_id),
  };
}

function applicableVariants(requirement: Requirement, indexes: ForecastIndexes): ForecastVariant[] {
  if (!requirement.variantId) return indexes.variantsByProduct.get(requirement.productId) ?? [];
  const variant = indexes.variantsById.get(requirement.variantId);
  return variant ? [variant] : [];
}

function currentStock(requirement: Requirement, variants: ForecastVariant[], indexes: ForecastIndexes): number {
  if (requirement.variantId) return nonNegativeNumber(indexes.variantsById.get(requirement.variantId)?.stock_quantity);
  if (variants.length > 0) return variants.reduce((total, variant) => total + nonNegativeNumber(variant.stock_quantity), 0);
  return nonNegativeNumber(indexes.productsById.get(requirement.productId)?.stock_quantity);
}

function futureEntries(variants: ForecastVariant[], indexes: ForecastIndexes, hoje: string): SupplyEntry[] {
  return aggregateEntries(variants.flatMap((variant) =>
    (indexes.sourcesByVariant.get(variant.id) ?? []).flatMap((source) => sourceEntries(source, hoje)),
  ));
}

function calculateRisk(requirement: Requirement, indexes: ForecastIndexes, hoje: string): RiskCalculation | null {
  const variants = applicableVariants(requirement, indexes);
  const availableNow = currentStock(requirement, variants, indexes);
  const deficit = Math.max(0, requirement.required - availableNow);
  if (deficit === 0) return null;

  const entries = futureEntries(variants, indexes, hoje);
  let available = availableNow;
  let coverageDate: string | null = null;
  for (const entry of entries) {
    available += entry.quantity;
    if (available >= requirement.required) {
      coverageDate = entry.date;
      break;
    }
  }
  return {
    coverageDate,
    item: {
      itemId: requirement.itemId,
      itemName: requirement.itemName,
      deficit,
      nextEntryDate: entries[0]?.date ?? null,
      nextEntryQty: entries[0]?.quantity ?? 0,
      coveredByForecast: Boolean(coverageDate),
    },
  };
}

interface ColetaDeRiscos {
  itemsAtRisk: KitStockForecast['itemsAtRisk'];
  incertezas: string[];
  latestCoverageDate: string | null;
}

/**
 * Percorre os requisitos e acumula o que entrou em risco, as fragilidades da
 * data final e a reposicao mais tardia. Extraida do calculo principal para
 * manter os dois lacoes de decisao legiveis.
 */
function coletarRiscos(
  requirements: Requirement[],
  { indexes, hoje, incertezaDias }: { indexes: ForecastIndexes; hoje: string; incertezaDias: number },
): ColetaDeRiscos {
  const itemsAtRisk: KitStockForecast['itemsAtRisk'] = [];
  const incertezas: string[] = [];
  let latestCoverageDate: string | null = null;
  for (const requirement of requirements) {
    const risk = calculateRisk(requirement, indexes, hoje);
    if (!risk) continue;
    itemsAtRisk.push(risk.item);
    if (!risk.coverageDate) {
      incertezas.push(`${risk.item.itemName}: sem reposicao prevista, a data final pode escorregar.`);
      continue;
    }
    // Reposicao que chega depois do prazo que o comprador ja considera certo: a
    // data existe, mas e fragil. Dizer isso e melhor do que entregar um numero firme.
    if (incertezaDias > 0 && risk.coverageDate > addDays(hoje, incertezaDias)) {
      incertezas.push(`${risk.item.itemName}: reposicao so chega em ${risk.coverageDate}, depois da folga de ${incertezaDias} dias.`);
    }
    if (!latestCoverageDate || risk.coverageDate > latestCoverageDate) {
      latestCoverageDate = risk.coverageDate;
    }
  }
  return { itemsAtRisk, incertezas, latestCoverageDate };
}

/** Exportada para que a regra de disponibilidade seja testada sem rede. */
export function calculateKitStockForecast(
  items: KitItem[],
  kitQuantity: number,
  { products, variants, sources }: ForecastData,
  hoje: string = hojeIso(),
  opcoes: KitStockForecastOptions = {},
): KitStockForecast {
  const bufferDays = diasValidos(opcoes.bufferDays, BUFFER_DAYS_PADRAO);
  const incertezaDias = diasValidos(opcoes.incertezaDias, INCERTEZA_DIAS_PADRAO);
  const indexes = createIndexes({ products, variants, sources });
  const { itemsAtRisk, incertezas, latestCoverageDate } = coletarRiscos(
    buildRequirements(items, kitQuantity),
    { indexes, hoje, incertezaDias },
  );

  const hasCompleteReplenishmentForecast = itemsAtRisk.every((item) => item.coveredByForecast);
  return {
    idealClosingDate: hasCompleteReplenishmentForecast && latestCoverageDate
      ? addDays(latestCoverageDate, bufferDays)
      : null,
    bufferDays,
    itemsAtRisk,
    ready: itemsAtRisk.length === 0,
    hasCompleteReplenishmentForecast,
    incertezas,
  };
}

export function useKitStockForecast(
  items: KitItem[],
  kitQuantity: number,
  opcoes: KitStockForecastOptions = {},
) {
  const productIds = [...new Set(items.map((item) => item.id).filter(Boolean))].sort();
  const bufferDays = diasValidos(opcoes.bufferDays, BUFFER_DAYS_PADRAO);
  return useQuery({
    queryKey: [...kitStockForecastQueryKey(items, kitQuantity), String(bufferDays), String(opcoes.incertezaDias ?? INCERTEZA_DIAS_PADRAO)],
    queryFn: async (): Promise<KitStockForecast> => {
      if (productIds.length === 0) {
        return { idealClosingDate: null, bufferDays, itemsAtRisk: [], ready: true, hasCompleteReplenishmentForecast: true, incertezas: [] };
      }

      const [productsResult, variantsResult] = await Promise.all([
        invokeExternalDb<ForecastProduct>({
          table: 'products', operation: 'select', select: 'id,stock_quantity',
          filters: { id: productIds, is_active: true }, limit: productIds.length,
        }),
        invokeExternalDb<ForecastVariant>({
          table: 'product_variants', operation: 'select', select: 'id,product_id,stock_quantity',
          filters: { product_id: productIds, is_active: true }, limit: 500,
        }),
      ]);
      const variantIds = (variantsResult.records ?? []).map((variant) => variant.id);
      const sourcesResult = variantIds.length > 0
        ? await invokeExternalDb<ForecastSupplierSource>({
          table: 'variant_supplier_sources', operation: 'select',
          select: 'variant_id,next_quantity_1,next_date_1,next_quantity_2,next_date_2,next_quantity_3,next_date_3',
          filters: { variant_id: variantIds, is_active: true }, limit: 1_500,
        })
        : { records: [] };

      return calculateKitStockForecast(items, kitQuantity, {
        products: productsResult.records ?? [],
        variants: variantsResult.records ?? [],
        sources: sourcesResult.records ?? [],
      }, undefined, opcoes);
    },
    enabled: productIds.length > 0 && kitQuantity > 0,
    staleTime: 2 * 60 * 1000,
  });
}
