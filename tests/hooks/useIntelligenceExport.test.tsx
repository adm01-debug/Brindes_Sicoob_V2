/**
 * ADM-46: a exportação de Inteligência Comercial precisa ler o formato real
 * devolvido por `useCategoryRanking` ({ items, marketAvailable, marketError }).
 * Antes a exportação tratava a resposta como lista, então o CSV de categorias
 * saía vazio (ou estourava no `.map`) sempre que havia ranking.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';

const exportTrendsCsv = vi.fn();
vi.mock('@/lib/trends-export', () => ({ exportTrendsCsv: (...args: unknown[]) => exportTrendsCsv(...args) }));

const ranking = {
  items: [
    {
      categoryId: 'c1',
      categoryName: 'Brinquedos',
      internalRevenue: 1234.5,
      internalQty: 10,
      internalOrders: 4,
      marketDepleted: 3,
      totalScore: 88.4,
    },
  ],
  marketAvailable: true,
  marketError: null,
};

const vazio = { data: undefined };
vi.mock('@/hooks/useCommercialIntelligence', () => ({
  useCommercialKPIs: () => ({ data: { totalQuotes: 1, totalOrders: 1, conversionRate: 100, totalRevenue: 10, averageTicket: 10 } }),
  useCategoryRanking: () => ({ data: ranking }),
  useTrendingProducts: () => vazio,
  useSupplierSales: () => vazio,
  useSegmentAnalysis: () => vazio,
  useTopClients: () => vazio,
  useOpportunities: () => vazio,
}));

import { useIntelligenceExport } from '@/hooks/useIntelligenceExport';

describe('useIntelligenceExport — categorias', () => {
  beforeEach(() => exportTrendsCsv.mockClear());

  it('exporta as categorias do formato { items }', () => {
    const { result } = renderHook(() => useIntelligenceExport({ days: 30 }));
    expect(result.current.exportarCategorias()).toBe(true);
    expect(exportTrendsCsv).toHaveBeenCalledTimes(1);
    const [nome, linhas] = exportTrendsCsv.mock.calls[0] as [string, Array<Record<string, unknown>>];
    expect(nome).toBe('inteligencia_comercial_categorias');
    expect(linhas).toHaveLength(1);
    expect(linhas[0].Categoria).toBe('Brinquedos');
    expect(linhas[0]['Receita interna (R$)']).toBe('1234,50');
    expect(linhas[0].Score).toBe(88);
  });

  it('nao exporta nada quando o hook devolve lista vazia (sem sessao)', async () => {
    vi.resetModules();
    vi.doMock('@/hooks/useCommercialIntelligence', () => ({
      useCommercialKPIs: () => vazio,
      useCategoryRanking: () => ({ data: [] }),
      useTrendingProducts: () => vazio,
      useSupplierSales: () => vazio,
      useSegmentAnalysis: () => vazio,
      useTopClients: () => vazio,
      useOpportunities: () => vazio,
    }));
    const mod = await import('@/hooks/useIntelligenceExport');
    const { result } = renderHook(() => mod.useIntelligenceExport({ days: 30 }));
    expect(result.current.exportarCategorias()).toBe(false);
    expect(exportTrendsCsv).not.toHaveBeenCalled();
    vi.doUnmock('@/hooks/useCommercialIntelligence');
  });
});
