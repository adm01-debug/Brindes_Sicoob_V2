/**
 * Registra a busca do catalogo em `search_analytics`.
 *
 * A tabela, os indices, a RLS, os paineis de tendencia e a edge `trends-insights`
 * ja existiam, mas `trackSearch` so era chamado em `/busca-avancada`: a busca
 * principal do catalogo nunca registrava nada, entao a tabela ficou vazia e o
 * painel de demanda nao atendida nunca teve o que mostrar.
 *
 * Regra que nao pode ser quebrada: o catalogo carrega em etapas, entao registrar
 * antes de terminar grava "0 resultados" falso — e zero resultado e justamente o
 * sinal de negocio que o painel procura (`idx_search_analytics_zero_results`).
 * Por isso so registra com a contagem ja confiavel.
 */
import { useEffect, useRef } from 'react';
import { useProductAnalytics } from '@/hooks/useProductAnalytics';

export interface EntradaDeTelemetriaDeBusca {
  /** Termo digitado pelo vendedor. Vazio = nao ha busca em curso. */
  termo: string | undefined | null;
  /** Quantos produtos a busca devolveu, ja com os filtros aplicados. */
  totalResultados: number;
  /** `true` so quando a contagem e confiavel: catalogo carregado e filtro aplicado. */
  contagemConfiavel: boolean;
  /** Filtros ativos junto com a busca, para o painel separar busca de filtro. */
  filtrosUsados?: Record<string, unknown>;
}

/** Termo normalizado como a tabela guarda, ou `null` quando nao ha busca. */
export function termoRegistravel(termo: string | undefined | null): string | null {
  const limpo = (termo ?? '').trim().toLowerCase();
  return limpo === '' ? null : limpo;
}

/**
 * Decide se esta busca deve virar linha agora. Separado do efeito para poder ser
 * conferido sem montar a pagina inteira do catalogo.
 */
export function deveRegistrar(
  termo: string | null,
  contagemConfiavel: boolean,
  ultimoRegistrado: string | null,
): boolean {
  if (termo === null) return false;
  if (!contagemConfiavel) return false;
  return termo !== ultimoRegistrado;
}

export function useSearchTelemetry(entrada: EntradaDeTelemetriaDeBusca): void {
  const { trackSearch } = useProductAnalytics();
  const ultimoRegistrado = useRef<string | null>(null);

  const termo = termoRegistravel(entrada.termo);
  const { totalResultados, contagemConfiavel, filtrosUsados } = entrada;

  useEffect(() => {
    // Termo apagado libera o mesmo termo para ser registrado de novo depois.
    if (termo === null) {
      ultimoRegistrado.current = null;
      return;
    }
    if (!deveRegistrar(termo, contagemConfiavel, ultimoRegistrado.current)) return;

    ultimoRegistrado.current = termo;
    void trackSearch({
      searchTerm: termo,
      resultsCount: totalResultados,
      filtersUsed: filtrosUsados ?? {},
    });
  }, [termo, totalResultados, contagemConfiavel, filtrosUsados, trackSearch]);
}
