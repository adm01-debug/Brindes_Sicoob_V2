/**
 * PLB-39 — revisão depois da aprovação e cancelamento parcial.
 *
 * O banco decide e aplica (`request_sicoob_order_change` /
 * `decide_sicoob_order_change`). Estas funções só descrevem o fluxo para a UI:
 * quais pedidos aceitam revisão, quem pode decidir e o que cada escopo muda.
 */

export type EscopoRevisao = 'item_quantity' | 'item_cancel' | 'destination_cancel' | 'destination_quantity';

export type StatusRevisao = 'pending' | 'approved' | 'rejected' | 'applied';

export type RevisaoPedido = {
  change_id: string;
  escopo: EscopoRevisao;
  status: StatusRevisao;
  item_id: string;
  item_nome: string | null;
  destination_id: string | null;
  destino_nome: string | null;
  quantidade_antes: number | null;
  quantidade_depois: number | null;
  total_antes: number;
  total_depois: number;
  motivo: string;
  solicitado_por: string;
  solicitado_em: string;
  decidido_por: string | null;
  decidido_em: string | null;
  nota_decisao: string | null;
  handoff_invalidado: string | null;
  artes_invalidadas: number;
};

export type RevisaoPendente = {
  change_id: string;
  order_id: string;
  order_number: string | null;
  escopo: EscopoRevisao;
  item_nome: string | null;
  quantidade_antes: number | null;
  quantidade_depois: number | null;
  total_antes: number;
  total_depois: number;
  motivo: string;
  solicitado_em: string;
  dias_aguardando: number;
};

export const ESCOPOS_REVISAO: { valor: EscopoRevisao; rotulo: string; descricao: string }[] = [
  { valor: 'item_quantity', rotulo: 'Alterar quantidade', descricao: 'Muda a quantidade do item e recalcula o total.' },
  { valor: 'item_cancel', rotulo: 'Cancelar item', descricao: 'Remove o item do pedido e dos destinos.' },
  { valor: 'destination_quantity', rotulo: 'Alterar destino', descricao: 'Muda quanto vai para um destino específico.' },
  { valor: 'destination_cancel', rotulo: 'Cancelar destino', descricao: 'Retira um destino da distribuição do item.' },
];

const STATUS_FECHADOS = new Set(['completed', 'cancelled', 'rejected']);

export function pedidoAceitaRevisao(orderStatus: string | null | undefined): boolean {
  if (!orderStatus) return false;
  return !STATUS_FECHADOS.has(orderStatus);
}

export function escopoExigeDestino(escopo: EscopoRevisao): boolean {
  return escopo === 'destination_cancel' || escopo === 'destination_quantity';
}

export function escopoExigeQuantidade(escopo: EscopoRevisao): boolean {
  return escopo === 'item_quantity' || escopo === 'destination_quantity';
}

export function rotuloEscopo(escopo: EscopoRevisao): string {
  return ESCOPOS_REVISAO.find((item) => item.valor === escopo)?.rotulo ?? escopo;
}

export function podeDecidirRevisao(
  revisao: Pick<RevisaoPedido, 'status' | 'solicitado_por'> | null,
  actorId: string | null | undefined,
): boolean {
  if (!revisao || revisao.status !== 'pending') return false;
  if (!actorId) return false;
  return revisao.solicitado_por !== actorId;
}

export function motivoRevisaoValido(motivo: string): boolean {
  return motivo.trim().length >= 20;
}

export function notaRecusaValida(nota: string): boolean {
  return nota.trim().length >= 10;
}

export function quantidadeNovaValida(valor: string | number | null | undefined): boolean {
  if (valor === null || valor === undefined || valor === '') return false;
  const numero = typeof valor === 'number' ? valor : Number(valor);
  return Number.isInteger(numero) && numero >= 0;
}

export function variacaoTotal(revisao: Pick<RevisaoPedido, 'total_antes' | 'total_depois'>): number {
  return Number((revisao.total_depois - revisao.total_antes).toFixed(2));
}

export function formatarMoeda(valor: number): string {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function descreverEfeito(revisao: Pick<RevisaoPedido, 'escopo' | 'quantidade_antes' | 'quantidade_depois' | 'artes_invalidadas' | 'handoff_invalidado'>): string {
  const quantidade = revisao.quantidade_depois === null ? 'cancelado' : String(revisao.quantidade_depois);
  const base = `${rotuloEscopo(revisao.escopo)}: ${revisao.quantidade_antes ?? '-'} -> ${quantidade}`;
  const artes = revisao.artes_invalidadas > 0 ? `, ${revisao.artes_invalidadas} arte(s) reaberta(s)` : '';
  const handoff = revisao.handoff_invalidado ? ', pacote ao fornecedor invalidado' : '';
  return `${base}${artes}${handoff}`;
}