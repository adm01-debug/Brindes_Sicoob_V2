import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * FE-092 — teto de alçada da cooperativa (decisão da Diretoria).
 * `null` quando a cooperativa não configura teto: a regra fica desligada.
 */
export function useBoardCeiling(cooperativeId?: string | null) {
  const { data, isLoading } = useQuery({
    queryKey: ["cooperativa_board_ceiling", cooperativeId],
    queryFn: async () => {
      if (!cooperativeId) return null;
      const { data, error } = await supabase
        .from("cooperativas")
        .select("alcada_superior_threshold")
        .eq("id", cooperativeId)
        .maybeSingle();
      if (error) throw error;
      const threshold = data?.alcada_superior_threshold ?? null;
      return threshold !== null && threshold > 0 ? Number(threshold) : null;
    },
    enabled: Boolean(cooperativeId),
  });

  const ceiling = data ?? null;
  return {
    ceiling,
    isLoading,
    exceedsCeiling: (amount: number) => ceiling !== null && amount > ceiling,
  };
}