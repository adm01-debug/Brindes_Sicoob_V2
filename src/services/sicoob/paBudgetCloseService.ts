/**
 * PLB-43 - encerramento da competencia da verba do PA.
 *
 * O fechamento nao e mais um UPDATE do cliente: `pa_budget_close_competence`
 * so encerra a competencia quando a conciliacao tripla fecha (documento fiscal,
 * pagamento e recebimento fisico). Este servico transporta a decisao e os
 * bloqueios calculados pelo banco.
 *
 * Antes da migration `20261212240000` o banco so tem o overload de 4 argumentos
 * e `sicoob_budget_close_blockers` nao existe. Nesse estado a tela informa que a
 * conciliacao ainda nao esta ativa, em vez de inventar bloqueio.
 */
import { supabase } from "@/integrations/supabase/client";

export interface BudgetCloseBlocker {
  motivo: string;
  pedidos: number;
  valor: number;
}

export interface CloseBlockersResult {
  blockers: BudgetCloseBlocker[];
  conciliacaoAtiva: boolean;
}

const BLOCKER_LABELS: Record<string, string> = {
  verba_divergente: "Verba divergente do consumo dos pedidos",
  pedido_entregue_sem_documento_fiscal: "Pedido entregue sem documento fiscal",
  recebimento_parcial_sem_quitacao: "Recebimento parcial sem quitação",
  pedido_concluido_sem_baixa_financeira: "Pedido concluído sem baixa financeira",
};

export function blockerLabel(motivo: string): string {
  return BLOCKER_LABELS[motivo] ?? motivo;
}

export function blockerValueText(blocker: BudgetCloseBlocker): string {
  const valor = `R$ ${Math.abs(blocker.valor).toLocaleString()}`;
  if (blocker.motivo === "verba_divergente") return valor;
  return `${blocker.pedidos} pedido(s) · ${valor}`;
}

/** Codigo do PostgREST quando a funcao RPC nao existe no schema exposto. */
export const RPC_AUSENTE = "PGRST202";

export async function loadBudgetCloseBlockers(
  paId: string,
  ano: number,
  mes: number,
): Promise<CloseBlockersResult> {
  const { data, error } = await supabase.rpc("sicoob_budget_close_blockers", {
    p_pa_id: paId,
    p_ano: ano,
    p_mes: mes,
  });

  if (error) {
    if (error.code === RPC_AUSENTE) return { blockers: [], conciliacaoAtiva: false };
    throw error;
  }

  return { blockers: (data ?? []) as BudgetCloseBlocker[], conciliacaoAtiva: true };
}

export interface ChangeCompetenceInput {
  paId: string;
  ano: number;
  mes: number;
  fechar: boolean;
  ignorarDivergencias?: boolean;
}

export async function changeBudgetCompetence(input: ChangeCompetenceInput): Promise<void> {
  const args: {
    p_pa_id: string;
    p_ano: number;
    p_mes: number;
    p_fechar: boolean;
    p_ignorar_divergencias?: boolean;
  } = {
    p_pa_id: input.paId,
    p_ano: input.ano,
    p_mes: input.mes,
    p_fechar: input.fechar,
  };
  // O overload de 4 argumentos nao conhece a sobreposicao: so envie se usada.
  if (input.ignorarDivergencias) args.p_ignorar_divergencias = true;

  const { error } = await supabase.rpc("pa_budget_close_competence", args);
  if (error) throw error;
}

export function competenceErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message) return message;
  }
  return fallback;
}
