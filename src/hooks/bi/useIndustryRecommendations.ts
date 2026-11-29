import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import {
  INDUSTRY_RECOMMENDATIONS,
  resolveIndustryRecommendation,
  type IndustryRecommendation,
} from "@/lib/bi/industryRecommendations";

/**
 * Curadoria por ramo (ADM-39).
 *
 * Antes a lista era a constante `INDUSTRY_RECOMMENDATIONS`: trocar uma sugestão
 * exigia deploy. Agora ela é lida de `industry_recommendations` /
 * `industry_recommendation_products`, editáveis no admin. A constante continua
 * valendo como fallback — se a tabela estiver vazia (banco novo, migration não
 * aplicada) ou a consulta falhar, o BI não fica sem sugestão.
 */

export const FALLBACK_RECOMMENDATION: IndustryRecommendation =
  INDUSTRY_RECOMMENDATIONS[0] ?? {
    ramo: "Geral",
    aliases: [],
    categories: [],
    rationale: "Produtos universais com alta aceitação em qualquer setor.",
    suggestedProducts: [],
  };

interface RecRow {
  ramo: string;
  aliases: string[] | null;
  categories: string[] | null;
  rationale: string | null;
  is_fallback: boolean;
  industry_recommendation_products: Array<{
    name: string;
    category: string | null;
    price_from: number | null;
    price_to: number | null;
    reason: string | null;
    position: number | null;
  }> | null;
}

export function rowToRecommendation(row: RecRow): IndustryRecommendation {
  const produtos = [...(row.industry_recommendation_products ?? [])]
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .map((p) => ({
      name: p.name,
      category: p.category ?? "",
      priceFrom: Number(p.price_from) || 0,
      priceTo: Number(p.price_to) || 0,
      reason: p.reason ?? "",
    }));
  return {
    ramo: row.ramo,
    aliases: row.aliases ?? [],
    categories: row.categories ?? [],
    rationale: row.rationale ?? "",
    suggestedProducts: produtos,
  };
}

/** Mesma regra de match do `resolveIndustryRecommendation`, sobre a lista vinda do banco. */
export function matchRecommendation(
  lista: readonly IndustryRecommendation[],
  ramoAtividade?: string | null,
): IndustryRecommendation | null {
  if (!ramoAtividade) return null;
  const needle = ramoAtividade.toLowerCase().trim();
  if (!needle) return null;
  return (
    lista.find(
      (r) =>
        r.ramo.toLowerCase() === needle ||
        r.aliases.some((a) => needle.includes(a.toLowerCase()) || a.toLowerCase().includes(needle)),
    ) ?? null
  );
}

export function pickRecommendation(
  lista: readonly IndustryRecommendation[],
  ramoAtividade?: string | null,
): IndustryRecommendation {
  const encontrada = matchRecommendation(lista, ramoAtividade);
  if (encontrada) return encontrada;
  const fallback = lista.find((r) => r.ramo === "Geral");
  return fallback ?? resolveIndustryRecommendation(ramoAtividade);
}

export function useIndustryRecommendations(ramoAtividade?: string | null) {
  const query = useQuery<IndustryRecommendation[]>({
    queryKey: ["industry-recommendations"],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("industry_recommendations")
        .select("ramo, aliases, categories, rationale, is_fallback, industry_recommendation_products(name, category, price_from, price_to, reason, position)")
        .eq("is_active", true);
      if (error) throw error;
      return ((data ?? []) as RecRow[]).map(rowToRecommendation);
    },
  });

  const doBanco = query.data && query.data.length > 0 ? query.data : INDUSTRY_RECOMMENDATIONS;
  return {
    recommendation: pickRecommendation(doBanco, ramoAtividade),
    /** `true` quando a tela está mostrando a constante porque o banco não respondeu. */
    usandoFallback: !(query.data && query.data.length > 0),
    isLoading: query.isLoading,
  };
}
