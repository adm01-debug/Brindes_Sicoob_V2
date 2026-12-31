export type LoteStatus =
  | "draft"
  | "in_production"
  | "inspected"
  | "approved"
  | "rejected"
  | "cancelled";

export interface LoteProducao {
  id: string;
  order_id: string;
  order_item_id: string;
  batch_number: number;
  supplier_name: string;
  material: string;
  tecnica: string;
  material_confirmado_em: string | null;
  art_version: number | null;
  quantidade_planejada: number;
  quantidade_produzida: number;
  quantidade_rejeitada: number;
  status: LoteStatus;
  inspected_at: string | null;
  inspection_note: string | null;
}

export const ROTULO_LOTE_STATUS: Record<LoteStatus, string> = {
  draft: "Rascunho",
  in_production: "Em produção",
  inspected: "Inspecionado",
  approved: "Aprovado",
  rejected: "Reprovado",
  cancelled: "Cancelado",
};

/** Lote ainda aceita apontamento de produção. */
export function loteAceitaApontamento(status: LoteStatus): boolean {
  return status === "in_production";
}

/** Lote ainda pode ser inspecionado (aprovado ou reprovado). */
export function loteAceitaInspecao(status: LoteStatus): boolean {
  return status === "in_production" || status === "inspected";
}

/** Lote fechado, sem próxima ação possível. */
export function loteEncerrado(status: LoteStatus): boolean {
  return status === "approved" || status === "rejected" || status === "cancelled";
}

/** Material confirmado e pré-requisito de qualquer apontamento. */
export function materialConfirmado(lote: Pick<LoteProducao, "material_confirmado_em">): boolean {
  return Boolean(lote.material_confirmado_em);
}

export function quantidadePendente(lote: Pick<LoteProducao, "quantidade_planejada" | "quantidade_produzida" | "quantidade_rejeitada">): number {
  const restante = lote.quantidade_planejada - lote.quantidade_produzida - lote.quantidade_rejeitada;
  return restante > 0 ? restante : 0;
}

/** Quantidades válidas: inteiros >= 0 e soma dentro do planejado. */
export function apontamentoValido(
  lote: Pick<LoteProducao, "quantidade_planejada">,
  produzida: number,
  rejeitada: number,
): boolean {
  if (!Number.isInteger(produzida) || !Number.isInteger(rejeitada)) return false;
  if (produzida < 0 || rejeitada < 0) return false;
  return produzida + rejeitada <= lote.quantidade_planejada;
}

/** Taxa de rejeição do lote em pontos percentuais (0-100, arredondado). */
export function taxaRejeicao(lote: Pick<LoteProducao, "quantidade_planejada" | "quantidade_rejeitada">): number {
  if (lote.quantidade_planejada <= 0) return 0;
  return Math.round((lote.quantidade_rejeitada / lote.quantidade_planejada) * 100);
}

/** Lote só fecha como aprovado se tudo foi produzido e nada foi rejeitado. */
export function podeAprovarLote(
  lote: Pick<LoteProducao, "quantidade_planejada" | "quantidade_produzida" | "quantidade_rejeitada">,
): boolean {
  return lote.quantidade_produzida >= lote.quantidade_planejada && lote.quantidade_rejeitada === 0;
}

/** Nota de inspeção/cancelamento precisa de contexto (igual ao servidor). */
export function notaInspecaoValida(nota: string): boolean {
  return nota.trim().length >= 10;
}