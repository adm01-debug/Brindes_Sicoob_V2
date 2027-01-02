/**
 * useProductsLightweight — Minimal product data for selectors & catalog
 * 
 * Loads ~10x faster than useProducts (no color/variant enrichment).
 */
import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { fetchPromobrindProductsLightweight, invokeBatchBridge, type LightweightProduct } from '@/lib/external-db';

// Re-export type for consumers
export type { ProductLightweight } from '@/types/product-catalog';
import { fetchProdutosForaDaPaleta, lerEmLotes } from '@/lib/external-db/color-cadastro';
import type { Product, ProductLightweight } from '@/types/product-catalog';

function shouldRetryCatalog(failureCount: number, error: Error): boolean {
  return failureCount < 3 && !/CATALOG_NOT_CONFIGURED|CATALOG_READ_ONLY/.test(error.message);
}

function mapLightweight(p: LightweightProduct): ProductLightweight {
  const price = (p.sale_price ?? 0);
  const imageUrl = productImage(p);

  return {
    id: p.id,
    name: p.name,
    sku: p.sku,
    supplier_reference: p.supplier_reference ?? null,
    price: typeof price === 'number' ? price : 0,
    image_url: imageUrl,
    stock: p.stock_quantity ?? 0,
    brand: p.brand,
    category_id: productCategoryId(p),
    is_active: p.is_active,
    min_quantity: p.min_quantity ?? null,
    allows_personalization: p.allows_personalization === true,
    is_featured: p.is_featured === true,
    is_bestseller: p.is_bestseller === true,
    is_new: p.is_new === true,
  };
}

function productImage(product: LightweightProduct): string {
  return product.primary_image_url || '/placeholder.svg';
}

function productCategoryId(product: LightweightProduct): string | null {
  return product.category_id || product.main_category_id;
}

function productCategoryNumericId(product: LightweightProduct): number {
  return parseInt(productCategoryId(product) || "0") || 0;
}

function productSupplierId(product: LightweightProduct): string {
  return product.supplier_id || product.brand || "unknown";
}

function productSupplierName(product: LightweightProduct): string {
  return product.brand || "Fornecedor";
}

function getStockStatus(stock: number): 'in-stock' | 'low-stock' | 'out-of-stock' {
  if (stock <= 0) return 'out-of-stock';
  if (stock < 10) return 'low-stock';
  return 'in-stock';
}

function productCatalogFlags(product: LightweightProduct): Pick<
  Product,
  'featured' | 'newArrival' | 'onSale' | 'isKit' | 'hasCommercialPackaging' | 'allowsPersonalization'
> {
  return {
    featured: Boolean(product.is_featured),
    newArrival: Boolean(product.is_new),
    onSale: Boolean(product.is_on_sale),
    isKit: product.is_kit ?? false,
    hasCommercialPackaging: product.has_commercial_packaging ?? false,
    allowsPersonalization: product.allows_personalization ?? false,
  };
}

export function mapLightweightToProduct(p: LightweightProduct): Product {
  const imageUrl = productImage(p);
  const price = p.sale_price ?? 0;
  const stock = p.stock_quantity ?? 0;
  return {
    id: p.id,
    name: p.name,
    description: '',
    category_id: productCategoryId(p),
    category_name: null,
    price: typeof price === 'number' ? price : 0,
    image_url: imageUrl,
    images: [imageUrl],
    sku: p.sku,
    stock,
    colors: [],
    materials: [],
    supplier_reference: p.supplier_reference ?? null,
    brand: p.brand,
    is_active: p.is_active,
    minQuantity: p.min_quantity ?? 1,
    stockStatus: getStockStatus(stock),
    ...productCatalogFlags(p),
    gender: p.gender ?? null,
    category: {
      id: productCategoryNumericId(p),
      name: "Sem categoria",
    },
    supplier: {
      id: productSupplierId(p),
      name: productSupplierName(p),
    },
    tags: {
      publicoAlvo: [],
      datasComemorativas: [],
      endomarketing: [],
      ramo: [],
      nicho: [],
    },
    dimensions: {},
    // SSOT externo. `price_freshness_threshold_days` ainda não vem na lightweight
    // (coluna inexistente no BD externo) — fica null e o util cai no default 60d
    // ou no override local resolvido pelo consumidor.
    priceUpdatedAt: p.price_updated_at ?? null,
    priceFreshnessThresholdDays: null,
  };
}

// ============================================
// INFINITE CATALOG HOOK
// ============================================

// Mantém a primeira resposta pequena e previsível. O bridge canônico entrega
// dois lotes de 100 em poucos segundos; lotes de 800 retêm a primeira tela por
// mais de 15 s quando o banco externo está sob concorrência.
export const CATALOG_INITIAL_PAGE_SIZE = 100;
export const CATALOG_PAGE_SIZE = 800;
export const CATALOG_BATCH_PAGES = 2;
// `price_updated_at` é o SSOT da idade do preço (trigger no BD externo).
// `price_freshness_threshold_days` ainda NÃO existe no BD externo — quando
// existir, basta acrescentar à lista; o mapper já trata como opcional.
export const PRODUCT_SELECT_LIGHTWEIGHT = 'id, name, sku, sale_price, primary_image_url, supplier_id, category_id, main_category_id, brand, is_active, stock_quantity, min_quantity, is_featured, is_bestseller, is_new, is_on_sale, is_kit, allows_personalization, gender, price_updated_at';

interface CatalogPage {
  products: Product[];
  nextOffset: number | null; // null = no more pages
  totalEstimate: number | null;
}

type BatchResults = Awaited<ReturnType<typeof invokeBatchBridge>>;

function buildCatalogBatch(offset: number, filters: Record<string, unknown>, pagesToFetch: number, pageSize: number) {
  const orderBy = { column: 'name', ascending: true };
  const firstLoad = offset === 0;
  return Array.from({ length: pagesToFetch }, (_, index) => ({
    table: 'products',
    operation: 'select' as const,
    select: PRODUCT_SELECT_LIGHTWEIGHT,
    filters,
    orderBy,
    limit: pageSize,
    offset: offset + index * pageSize,
    ...(index === 0 && firstLoad ? { countMode: 'exact' as const } : {}),
  }));
}

function assertCompleteBatch(results: BatchResults, expectedLength: number): void {
  const invalid = results.length !== expectedLength || results.some(result => (
    !result.success
    || !Array.isArray(result.data?.records)
    || result.data?.meta?.pagination_degraded === true
  ));
  if (!invalid) return;
  throw new Error(results.find(result => !result.success)?.error || 'Consulta incompleta ao catálogo externo');
}

function mapCatalogBatch(results: BatchResults): { products: Product[]; totalEstimate: number | null; lastPageSize: number } {
  const products: Product[] = [];
  let totalEstimate: number | null = null;
  let lastPageSize = 0;
  for (const result of results) {
    if (!result.success || !result.data?.records) continue;
    products.push(...(result.data.records as LightweightProduct[]).map(mapLightweightToProduct));
    lastPageSize = result.data.records.length;
    if (typeof result.data.count === 'number' && totalEstimate === null) totalEstimate = result.data.count;
  }
  return { products, totalEstimate, lastPageSize };
}

async function fallbackCatalogPage(
  offset: number,
  pageSize: number,
  search?: string,
): Promise<CatalogPage> {
  const fallbackProducts = await fetchPromobrindProductsLightweight({
    search,
    limit: pageSize,
    offset,
    orderBy: { column: 'name', ascending: true },
    filters: { is_active: true },
  });
  return {
    products: fallbackProducts.map(mapLightweightToProduct),
    nextOffset: fallbackProducts.length === pageSize ? offset + pageSize : null,
    totalEstimate: null,
  };
}

/**
 * Fetches a batch of catalog pages starting at the given offset.
 * A primeira chamada busca 2 páginas (200 produtos) via batch bridge.
 * As chamadas seguintes buscam 1 página (800 produtos) em segundo plano para
 * completar o catálogo com poucos round-trips.
 */
async function fetchRawCatalogPage(
  offset: number,
  isFirstLoad: boolean,
  filters: Record<string, unknown>,
  search?: string,
): Promise<CatalogPage> {
  const pagesToFetch = isFirstLoad ? CATALOG_BATCH_PAGES : 1;
  const pageSize = isFirstLoad ? CATALOG_INITIAL_PAGE_SIZE : CATALOG_PAGE_SIZE;
  const batchQueries = buildCatalogBatch(offset, filters, pagesToFetch, pageSize);

  let batchResults;
  try {
    batchResults = await invokeBatchBridge(batchQueries);
    assertCompleteBatch(batchResults, batchQueries.length);
  } catch {
    return fallbackCatalogPage(offset, pageSize, search);
  }
  const { products, totalEstimate, lastPageSize } = mapCatalogBatch(batchResults);

  const fetchedUpTo = offset + pagesToFetch * pageSize;
  const hasMore = lastPageSize === pageSize;

  return {
    products,
    nextOffset: hasMore ? fetchedUpTo : null,
    totalEstimate,
  };
}

/** Quantos dos produtos fora da paleta casam com os filtros da listagem. */
async function contarForaDaPaleta(
  fora: Set<string>,
  filters: Record<string, unknown>,
): Promise<number> {
  const ids = [...fora];
  const consultas = [];
  for (let i = 0; i < ids.length; i += 150) {
    consultas.push({
      table: 'products',
      operation: 'select' as const,
      select: 'id',
      filters: { ...filters, id: ids.slice(i, i + 150) },
      limit: 150,
    });
  }
  return (await lerEmLotes(consultas)).length;
}

/** Acrescenta os produtos da paleta até o alvo; devolve quantos registros consumiu. */
function preencherPagina(
  pagina: Product[],
  lidos: Product[],
  fora: Set<string>,
  alvo: number,
): number {
  let consumidos = 0;
  while (consumidos < lidos.length && pagina.length < alvo) {
    const product = lidos[consumidos++];
    if (product && !fora.has(product.id)) pagina.push(product);
  }
  return consumidos;
}

async function totalNaPaleta(
  total: number | null,
  fora: Set<string>,
  filters: Record<string, unknown>,
): Promise<number | null> {
  if (total === null) return null;
  const escondidos = await contarForaDaPaleta(fora, filters).catch(() => null);
  return escondidos === null ? null : total - escondidos;
}

/**
 * E408: página só com produtos da paleta. Completa a página lendo mais do
 * catálogo; `nextOffset` aponta para o primeiro registro ainda não consumido.
 */
export async function fetchCatalogPage(
  offset: number,
  search?: string,
): Promise<CatalogPage> {
  const filters: Record<string, unknown> = { is_active: true };
  if (search) filters._search = search;
  const fora = await fetchProdutosForaDaPaleta();
  const isFirstLoad = offset === 0;
  // Página cheia = o tamanho que a primeira leitura teria sem o filtro.
  let alvo = Number.POSITIVE_INFINITY;
  const products: Product[] = [];
  let totalEstimate: number | null = null;
  let cursor: number | null = offset;

  while (cursor !== null && products.length < alvo) {
    const raw: CatalogPage = await fetchRawCatalogPage(cursor, isFirstLoad, filters, search);
    if (alvo === Number.POSITIVE_INFINITY) alvo = raw.products.length;
    if (cursor === 0) totalEstimate = await totalNaPaleta(raw.totalEstimate, fora, filters);
    const consumidos = preencherPagina(products, raw.products, fora, alvo);
    cursor = consumidos < raw.products.length ? cursor + consumidos : raw.nextOffset;
  }

  return { products, nextOffset: cursor, totalEstimate };
}

/**
 * Hook leve para buscar lista de produtos com campos mínimos.
 */
export function useProductsLightweight() {
  return useQuery<ProductLightweight[]>({
    queryKey: ['promobrind-products-lightweight', 'v3-page-100'],
    queryFn: async () => {
      const products = await fetchPromobrindProductsLightweight();
      return products.map(mapLightweight);
    },
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: shouldRetryCatalog,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });
}

/**
 * Hook com paginação infinita server-side para o catálogo.
 * Primeiro carregamento: 200 produtos (2 páginas batch).
 * Carregamentos seguintes: 100 produtos por vez, sob demanda.
 */
export function useProductsCatalog(filters?: { search?: string }) {
  const search = filters?.search || '';

  return useInfiniteQuery<CatalogPage, Error>({
    queryKey: ['promobrind-products-catalog', search],
    queryFn: ({ pageParam }) => fetchCatalogPage(pageParam as number, search || undefined),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextOffset,
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: shouldRetryCatalog,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });
}
