import { useMutation, useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { useAuditLog } from "@/hooks/admin/useAuditLog";
import type { IndustryRecommendation } from "@/lib/bi/industryRecommendations";

/**
 * Escrita da curadoria por ramo (ADM-39). Toda alteração vai para o audit log:
 * mudar a sugestão que o comercial vê para um setor inteiro é decisão de negócio.
 */
export interface RecommendationDraft {
  ramo: string;
  aliases: string[];
  categories: string[];
  rationale: string;
  suggestedProducts: IndustryRecommendation["suggestedProducts"];
}

const RECS = "industry_recommendations";
const PRODS = "industry_recommendation_products";

export function useIndustryRecommendationMutations() {
  const queryClient = useQueryClient();
  const { logAction } = useAuditLog();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["industry-recommendations"] });

  const upsert = useMutation({
    mutationFn: async ({ id, draft }: { id?: string; draft: RecommendationDraft }) => {
      const payload = {
        ramo: draft.ramo.trim(),
        aliases: draft.aliases,
        categories: draft.categories,
        rationale: draft.rationale,
      };
      const { data, error } = id
        ? await supabase.from(RECS).update(payload).eq("id", id).select("id").single()
        : await supabase.from(RECS).insert(payload).select("id").single();
      if (error) throw error;
      const recId = (data as { id: string }).id;

      // Substituir os produtos garante que a ordem e a remoção sejam respeitadas.
      const { error: delError } = await supabase.from(PRODS).delete().eq("recommendation_id", recId);
      if (delError) throw delError;
      if (draft.suggestedProducts.length > 0) {
        const { error: insError } = await supabase.from(PRODS).insert(
          draft.suggestedProducts.map((p, index) => ({
            recommendation_id: recId,
            position: index,
            name: p.name,
            category: p.category,
            price_from: p.priceFrom,
            price_to: p.priceTo,
            reason: p.reason,
          })),
        );
        if (insError) throw insError;
      }

      await logAction({
        action: id ? "UPDATE" : "INSERT",
        entityType: RECS,
        entityId: recId,
        oldValues: null,
        newValues: payload,
      });
      return recId;
    },
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from(RECS).delete().eq("id", id);
      if (error) throw error;
      await logAction({ action: "DELETE", entityType: RECS, entityId: id, oldValues: null, newValues: null });
    },
    onSuccess: invalidate,
  });

  /**
   * Semeia a tabela com a curadoria da constante. Sem isto, um banco novo fica
   * com a tabela vazia e o admin não tem o que editar.
   */
  const seed = useMutation({
    mutationFn: async (lista: readonly IndustryRecommendation[]) => {
      const { count, error: countError } = await supabase.from(RECS).select("id", { count: "exact", head: true });
      if (countError) throw countError;
      if ((count ?? 0) > 0) return 0;
      for (const rec of lista) {
        const { data, error } = await supabase
          .from(RECS)
          .insert({
            ramo: rec.ramo,
            aliases: rec.aliases,
            categories: rec.categories,
            rationale: rec.rationale,
            is_fallback: rec.ramo === "Geral",
          })
          .select("id")
          .single();
        if (error) throw error;
        const recId = (data as { id: string }).id;
        if (rec.suggestedProducts.length > 0) {
          const { error: insError } = await supabase.from(PRODS).insert(
            rec.suggestedProducts.map((p, index) => ({
              recommendation_id: recId,
              position: index,
              name: p.name,
              category: p.category,
              price_from: p.priceFrom,
              price_to: p.priceTo,
              reason: p.reason,
            })),
          );
          if (insError) throw insError;
        }
      }
      await logAction({ action: "INSERT", entityType: RECS, entityId: "seed", oldValues: null, newValues: { quantidade: lista.length } });
      return lista.length;
    },
    onSuccess: invalidate,
  });

  return { upsert, remove, seed };
}
