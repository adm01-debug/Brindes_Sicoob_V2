/**
 * useProductMatch — Finds matching products based on category, tags, nicho, and complementary relationships.
 *
 * Scoring:
 * - Same category: +30
 * - Shared tags (público, datas, endomarketing): +10 each
 * - Shared nicho/ramo: +15 each
 * - Same supplier: +5
 * - Complementary name keywords: +20
 *
 * A lógica pura vive em `@/lib/product-match` para ser testável sem React.
 */
import { useMemo } from 'react';
import type { Product } from '@/types/product-catalog';
import {
  DEFAULT_FILTERS,
  matchCandidate,
  type MatchFilters,
  type MatchResult,
  type MatchType,
} from '@/lib/product-match';

export type { MatchFilters, MatchResult, MatchType };

export function useProductMatch(
  sourceProduct: Product | null,
  allProducts: Product[],
  filters: Partial<MatchFilters> = {}
): { matches: MatchResult[]; isProcessing: boolean } {
  const mergedFilters = useMemo<MatchFilters>(() => ({
    minScore: filters.minScore ?? DEFAULT_FILTERS.minScore,
    matchTypes: filters.matchTypes ?? DEFAULT_FILTERS.matchTypes,
    categoryFilter: filters.categoryFilter,
    supplierFilter: filters.supplierFilter,
    onlyInStock: filters.onlyInStock ?? DEFAULT_FILTERS.onlyInStock,
  }), [
    filters.categoryFilter,
    filters.matchTypes,
    filters.minScore,
    filters.onlyInStock,
    filters.supplierFilter,
  ]);

  const matches = useMemo(() => {
    if (!sourceProduct || allProducts.length === 0) return [];

    return allProducts
      .map((candidate) => matchCandidate(candidate, sourceProduct, mergedFilters))
      .filter((match): match is MatchResult => match !== null)
      .sort((left, right) => right.score - left.score);
  }, [sourceProduct, allProducts, mergedFilters]);

  return { matches, isProcessing: false };
}
