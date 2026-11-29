/**
 * Auditoria de qualidade do catálogo — contagens reais.
 *
 * Antes o painel do admin multiplicava o tamanho do catálogo por percentuais
 * fixos (2% sem foto, 1% sem categoria), ou seja, inventava o número. Aqui as
 * contagens vêm da varredura paginada do próprio catálogo.
 */
import { fetchPromobrindProducts } from './products';

/** Teto de segurança: o painel não varre mais que isso por abertura. */
export const CATALOG_AUDIT_PAGE_SIZE = 200;
export const CATALOG_AUDIT_MAX_PAGES = 50;

export interface CatalogQualitySnapshot {
  /** Produtos efetivamente examinados. */
  scanned: number;
  /** Total informado pelo catálogo; null quando o bridge não devolveu count. */
  catalogSize: number | null;
  missingImages: number;
  missingCategories: number;
  missingDescription: number;
  duplicatedSkus: number;
  /** true quando a varredura parou antes de cobrir o catálogo inteiro. */
  partial: boolean;
}

export interface CatalogAuditProduct {
  id?: string | null;
  sku?: string | null;
  images?: string[] | null;
  primary_image_url?: string | null;
  image_url?: string | null;
  category_id?: string | null;
  main_category_id?: string | null;
  description?: string | null;
  short_description?: string | null;
}

function hasText(value: unknown): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

export function hasCatalogImage(product: CatalogAuditProduct): boolean {
  if (hasText(product.primary_image_url)) return true;
  if (hasText(product.image_url)) return true;
  return Array.isArray(product.images) && product.images.some((image) => hasText(image));
}

export function hasCatalogCategory(product: CatalogAuditProduct): boolean {
  return hasText(product.category_id) || hasText(product.main_category_id);
}

export function hasCatalogDescription(product: CatalogAuditProduct): boolean {
  return hasText(product.description) || hasText(product.short_description);
}

export function normalizeSku(sku: unknown): string | null {
  if (!hasText(sku)) return null;
  return String(sku).trim().toUpperCase();
}

export function emptySnapshot(): CatalogQualitySnapshot {
  return {
    scanned: 0,
    catalogSize: null,
    missingImages: 0,
    missingCategories: 0,
    missingDescription: 0,
    duplicatedSkus: 0,
    partial: false,
  };
}

export interface AccumulatedQuality {
  snapshot: CatalogQualitySnapshot;
  seenSkus: Set<string>;
}

export function accumulateQuality(
  state: AccumulatedQuality,
  products: CatalogAuditProduct[],
  catalogCount: number | null,
): AccumulatedQuality {
  const snapshot: CatalogQualitySnapshot = { ...state.snapshot };
  const seenSkus = new Set(state.seenSkus);
  if (catalogCount !== null) snapshot.catalogSize = catalogCount;

  for (const product of products) {
    snapshot.scanned += 1;
    if (!hasCatalogImage(product)) snapshot.missingImages += 1;
    if (!hasCatalogCategory(product)) snapshot.missingCategories += 1;
    if (!hasCatalogDescription(product)) snapshot.missingDescription += 1;

    const sku = normalizeSku(product.sku);
    if (!sku) continue;
    if (seenSkus.has(sku)) snapshot.duplicatedSkus += 1;
    else seenSkus.add(sku);
  }

  return { snapshot, seenSkus };
}

export interface FetchCatalogPage {
  (options: { limit: number; offset: number; returnCount: boolean }): Promise<CatalogPage>;
}

export interface CatalogPage {
  products: CatalogAuditProduct[];
  count: number | null;
}

function reachedEnd(records: CatalogAuditProduct[], pageSize: number, snapshot: CatalogQualitySnapshot, offset: number): boolean {
  if (records.length === 0) return true;
  if (records.length < pageSize) return true;
  return snapshot.catalogSize !== null && offset >= snapshot.catalogSize;
}

function isPartial(pages: number, maxPages: number, snapshot: CatalogQualitySnapshot): boolean {
  if (pages < maxPages) return false;
  if (snapshot.catalogSize === null) return true;
  return snapshot.scanned < snapshot.catalogSize;
}

/**
 * Varre o catálogo em páginas e devolve contagens reais.
 * Para no fim do catálogo, no teto de páginas ou quando uma página volta vazia.
 */
export async function auditCatalog(
  fetchPage: FetchCatalogPage = (options) =>
    fetchPromobrindProducts(options) as Promise<CatalogPage>,
  options: { pageSize?: number; maxPages?: number } = {},
): Promise<CatalogQualitySnapshot> {
  const pageSize = options.pageSize ?? CATALOG_AUDIT_PAGE_SIZE;
  const maxPages = options.maxPages ?? CATALOG_AUDIT_MAX_PAGES;

  let state: AccumulatedQuality = { snapshot: emptySnapshot(), seenSkus: new Set<string>() };
  let offset = 0;
  let pages = 0;

  while (pages < maxPages) {
    const outcome = await fetchPage({ limit: pageSize, offset, returnCount: offset === 0 });
    const records = outcome.products ?? [];
    state = accumulateQuality(state, records, outcome.count ?? null);
    pages += 1;
    offset += records.length;
    if (reachedEnd(records, pageSize, state.snapshot, offset)) break;
  }

  return { ...state.snapshot, partial: isPartial(pages, maxPages, state.snapshot) };
}
/** Percentual de produtos saudáveis para um dos problemas. */
export function healthPercentage(missing: number, scanned: number): number {
  if (scanned <= 0) return 100;
  return Math.max(0, Math.min(100, 100 - Math.round((missing / scanned) * 100)));
}