import { supabase } from "@/integrations/supabase/client";

export interface OrcamentoNaLixeira {
  id: string;
  code: string | null;
  client_name: string | null;
  total: number | null;
  deleted_at: string;
  seller_name: string | null;
  restaurar_permitido: boolean;
}

/** Quantos dias um orcamento pode ficar na lixeira antes da retencao legal. */
export const DIAS_DE_RETENCAO_DA_LIXEIRA = 5 * 365;

/**
 * Prazo de retencao (ADR 0008: hard delete so apos o periodo legal). A lixeira
 * nao apaga sozinha — o calculo aqui e informativo, para a tela nao sugerir que
 * o registro some.
 */
export function diasNaLixeira(deletedAt: string, hoje: Date = new Date()): number {
  const removido = new Date(deletedAt).getTime();
  if (Number.isNaN(removido)) return 0;
  return Math.max(0, Math.floor((hoje.getTime() - removido) / 86_400_000));
}

export const quotesTrashService = {
  async listar(limite = 50): Promise<OrcamentoNaLixeira[]> {
    const { data, error } = await supabase.rpc(
      "listar_orcamentos_excluidos" as never,
      { p_limite: limite } as never,
    );
    if (error) throw error;
    return ((data ?? []) as unknown) as OrcamentoNaLixeira[];
  },

  async restaurar(quoteId: string): Promise<void> {
    const { error } = await supabase.rpc(
      "restaurar_orcamento_excluido" as never,
      { p_quote_id: quoteId } as never,
    );
    if (error) throw error;
  },
};
