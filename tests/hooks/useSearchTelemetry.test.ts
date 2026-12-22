/**
 * A busca do catalogo tem de alimentar `search_analytics`.
 *
 * Medido em producao em 18/12/2026: `product_views` com 77 linhas (ultima em
 * 14/12) e `search_analytics` com ZERO linhas, nunca escrita. O mesmo hook
 * `useProductAnalytics` exporta os dois registradores; `trackSearch` so era
 * chamado em `AdvancedSearch.tsx`, montado apenas na rota `/busca-avancada`.
 * A busca principal (`SmartSearchInput` no catalogo e no FiltersPage) nunca
 * registrava — por isso 6 indices, a RLS, tres paineis e a edge
 * `trends-insights` liam uma tabela permanentemente vazia.
 *
 * O caso mais perigoso esta coberto aqui: registrar antes de o catalogo terminar
 * de carregar gravaria "0 resultados" falso, e zero resultado e justamente o
 * sinal que o painel de demanda nao atendida procura.
 */
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const trackSearch = vi.fn();

vi.mock('@/hooks/useProductAnalytics', () => ({
  useProductAnalytics: () => ({ trackSearch, trackProductView: vi.fn() }),
}));

const { deveRegistrar, termoRegistravel, useSearchTelemetry } = await import(
  '@/hooks/useSearchTelemetry'
);

beforeEach(() => {
  trackSearch.mockClear();
});

describe('termoRegistravel', () => {
  it('normaliza como a tabela guarda', () => {
    expect(termoRegistravel('  Caneta AZUL ')).toBe('caneta azul');
  });

  it('trata ausencia e espaco em branco como "sem busca"', () => {
    expect(termoRegistravel('')).toBeNull();
    expect(termoRegistravel('   ')).toBeNull();
    expect(termoRegistravel(undefined)).toBeNull();
    expect(termoRegistravel(null)).toBeNull();
  });
});

describe('deveRegistrar', () => {
  it('nao registra sem termo', () => {
    expect(deveRegistrar(null, true, null)).toBe(false);
  });

  it('nao registra enquanto a contagem nao e confiavel', () => {
    expect(deveRegistrar('caneta', false, null)).toBe(false);
  });

  it('nao repete o termo ja registrado', () => {
    expect(deveRegistrar('caneta', true, 'caneta')).toBe(false);
    expect(deveRegistrar('caneca', true, 'caneta')).toBe(true);
  });
});

describe('useSearchTelemetry', () => {
  it('nao registra enquanto o catalogo ainda carrega', () => {
    renderHook(() =>
      useSearchTelemetry({ termo: 'caneta', totalResultados: 0, contagemConfiavel: false }),
    );
    expect(trackSearch).not.toHaveBeenCalled();
  });

  it('registra uma vez quando a contagem fica confiavel', () => {
    const { rerender } = renderHook(
      (props: { pronto: boolean; total: number }) =>
        useSearchTelemetry({
          termo: 'caneta',
          totalResultados: props.total,
          contagemConfiavel: props.pronto,
        }),
      { initialProps: { pronto: false, total: 0 } },
    );
    expect(trackSearch).not.toHaveBeenCalled();

    rerender({ pronto: true, total: 12 });
    expect(trackSearch).toHaveBeenCalledTimes(1);
    expect(trackSearch).toHaveBeenCalledWith({
      searchTerm: 'caneta',
      resultsCount: 12,
      filtersUsed: {},
    });

    // Re-render sem mudanca de termo nao duplica a linha.
    rerender({ pronto: true, total: 12 });
    expect(trackSearch).toHaveBeenCalledTimes(1);
  });

  it('registra busca sem resultado, que e o sinal de demanda nao atendida', () => {
    renderHook(() =>
      useSearchTelemetry({ termo: 'brinde impossivel', totalResultados: 0, contagemConfiavel: true }),
    );
    expect(trackSearch).toHaveBeenCalledWith({
      searchTerm: 'brinde impossivel',
      resultsCount: 0,
      filtersUsed: {},
    });
  });

  it('registra o termo novo quando o vendedor troca a busca', () => {
    const { rerender } = renderHook(
      (props: { termo: string }) =>
        useSearchTelemetry({ termo: props.termo, totalResultados: 3, contagemConfiavel: true }),
      { initialProps: { termo: 'caneta' } },
    );
    rerender({ termo: 'caneca' });
    expect(trackSearch).toHaveBeenCalledTimes(2);
    expect(trackSearch).toHaveBeenLastCalledWith({
      searchTerm: 'caneca',
      resultsCount: 3,
      filtersUsed: {},
    });
  });

  it('apagar a busca libera o mesmo termo para ser registrado de novo', () => {
    const { rerender } = renderHook(
      (props: { termo: string }) =>
        useSearchTelemetry({ termo: props.termo, totalResultados: 3, contagemConfiavel: true }),
      { initialProps: { termo: 'caneta' } },
    );
    expect(trackSearch).toHaveBeenCalledTimes(1);

    rerender({ termo: '' });
    rerender({ termo: 'caneta' });
    expect(trackSearch).toHaveBeenCalledTimes(2);
  });

  it('leva os filtros ativos junto, para o painel separar busca de filtro', () => {
    renderHook(() =>
      useSearchTelemetry({
        termo: 'caneta',
        totalResultados: 7,
        contagemConfiavel: true,
        filtrosUsados: { categories: '2 selecionadas' },
      }),
    );
    expect(trackSearch).toHaveBeenCalledWith({
      searchTerm: 'caneta',
      resultsCount: 7,
      filtersUsed: { categories: '2 selecionadas' },
    });
  });
});
