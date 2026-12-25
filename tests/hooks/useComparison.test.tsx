import { beforeEach, describe, expect, it } from 'vitest';
import { useComparisonStore } from '@/stores/useComparisonStore';

// Este arquivo cobria o hook `useComparison`, duplicata de `useComparisonStore`
// sem nenhum consumidor (ADM-33). O store e o codigo de producao; a unica funcao
// exclusiva do hook, `getCompareProductsFromMap`, foi portada para ele.
describe('useComparisonStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useComparisonStore.setState({ compareItems: [], compareIds: [], compareCount: 0, isLoaded: false });
  });

  it('inicia sem produtos para comparar', () => {
    expect(useComparisonStore.getState().compareIds).toEqual([]);
    expect(useComparisonStore.getState().canAddMore).toBe(true);
  });

  it('adiciona e remove da comparacao', () => {
    const { addToCompare, removeFromCompare } = useComparisonStore.getState();
    addToCompare('prod-1');
    expect(useComparisonStore.getState().compareIds).toContain('prod-1');
    removeFromCompare('prod-1');
    expect(useComparisonStore.getState().compareIds).toEqual([]);
  });

  it('resolve produtos comparados pelo mapa do chamador', () => {
    const { addToCompare, getCompareProductsFromMap } = useComparisonStore.getState();
    addToCompare('prod-1');
    addToCompare('prod-2');
    const produtos = getCompareProductsFromMap((ids: string[]) => ids.map((id) => ({ id })));
    expect(produtos.map((p) => p.id).sort()).toEqual(['prod-1', 'prod-2']);
  });
});
