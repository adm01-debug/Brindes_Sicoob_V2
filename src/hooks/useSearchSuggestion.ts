import { useMemo } from "react";
import { sugerirCorrecao, type SugestaoDeBusca } from "@/utils/search-suggestion";

/**
 * PLB-03 — "Você quis dizer…" para uma busca que voltou vazia.
 * Sem resultados não há o que sugerir: devolve `null` e a UI mostra o vazio normal.
 */
export function useSearchSuggestion(
  termo: string,
  vocabulario: readonly string[],
  temResultados: boolean,
): SugestaoDeBusca | null {
  return useMemo(() => {
    if (temResultados) return null;
    return sugerirCorrecao(termo, vocabulario);
  }, [termo, vocabulario, temResultados]);
}
