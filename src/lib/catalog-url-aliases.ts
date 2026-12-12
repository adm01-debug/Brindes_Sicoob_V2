/**
 * FE-022: produtores de deep link do catálogo usam nomes históricos para os
 * mesmos parâmetros (`q` para busca, `categoria`/`category` para categoria,
 * `fornecedor` para fornecedor, `sort` para ordenação). A página de filtros
 * (`/filtros`) lê apenas os nomes canônicos; sem esta tradução o link abre a
 * vitrine inteira e o usuário não vê o recorte anunciado.
 */
import type { SortOption, ViewMode } from '@/hooks/catalog/useCatalogDisplay';

const SORT_ALIASES: Record<string, SortOption> = {
  name: 'name',
  nome: 'name',
  'price-asc': 'price-asc',
  price_asc: 'price-asc',
  'price-desc': 'price-desc',
  price_desc: 'price-desc',
  stock: 'stock',
  estoque: 'stock',
  newest: 'newest',
  recent: 'newest',
  recentes: 'newest',
  'color-match': 'color-match',
  'best-seller-supplier': 'best-seller-supplier',
  'best-seller-promo': 'best-seller-promo',
};

const VIEW_MODE_ALIASES: Record<string, ViewMode> = {
  grid: 'grid',
  grade: 'grid',
  list: 'list',
  lista: 'list',
  table: 'table',
  tabela: 'table',
};

export interface CatalogUrlAliases {
  search: string;
  categories: string[];
  suppliers: string[];
  sortBy: SortOption | null;
  viewMode: ViewMode | null;
}

function splitValues(raw: string | null): string[] {
  return (raw ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
}

function dedupe(values: string[]): string[] {
  return Array.from(new Set(values));
}

export function readCatalogUrlAliases(params: URLSearchParams): CatalogUrlAliases {
  const search = (params.get('search') ?? params.get('q') ?? '').trim();
  const categories = dedupe([
    ...splitValues(params.get('categories')),
    ...splitValues(params.get('category')),
    ...splitValues(params.get('categoria')),
  ]);
  const suppliers = dedupe([
    ...splitValues(params.get('suppliers')),
    ...splitValues(params.get('supplier')),
    ...splitValues(params.get('fornecedor')),
  ]);
  const sortRaw = (params.get('sortBy') ?? params.get('sort') ?? '').trim().toLowerCase();
  const viewRaw = (params.get('view') ?? params.get('viewMode') ?? params.get('modo') ?? '')
    .trim()
    .toLowerCase();

  return {
    search,
    categories,
    suppliers,
    sortBy: SORT_ALIASES[sortRaw] ?? null,
    viewMode: VIEW_MODE_ALIASES[viewRaw] ?? null,
  };
}
