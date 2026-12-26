/**
 * PLB-41 — passagem formal do pedido ao fornecedor.
 *
 * O banco é a fonte da verdade: o pacote só existe depois de
 * `send_sicoob_order_supplier_handoff` e o aceite só por
 * `decide_sicoob_order_supplier_handoff`. Estas funções puras apenas
 * descrevem o estado para a UI e não recalculam permissões.
 */

export type StatusHandoff = 'sent' | 'accepted' | 'divergent' | 'superseded';

export type HandoffFornecedor = {
  handoff_id: string;
  sequence: number;
  status: StatusHandoff;
  quote_version: number | null;
  artwork_version: number | null;
  content_sha256: string;
  sent_by: string;
  sent_at: string;
  decided_at: string | null;
  decision_note: string | null;
  divergences: string[] | null;
};

export type HandoffPendente = {
  handoff_id: string;
  order_id: string;
  order_number: string | null;
  cooperative_id: string | null;
  cooperative_name: string | null;
  sequence: number;
  status: StatusHandoff;
  sent_at: string;
  sent_by: string;
};

export const ROTULO_STATUS_HANDOFF: Record<StatusHandoff, string> = {
  sent: 'Aguardando fornecedor',
  accepted: 'Aceito pelo fornecedor',
  divergent: 'Divergência registrada',
  superseded: 'Substituído por envio novo',
};

export function rotuloStatusHandoff(status: StatusHandoff | string): string {
  return ROTULO_STATUS_HANDOFF[status as StatusHandoff] ?? String(status);
}

export function varianteStatusHandoff(
  status: StatusHandoff | string,
): 'default' | 'secondary' | 'destructive' | 'outline' {
  switch (status) {
    case 'accepted':
      return 'default';
    case 'divergent':
      return 'destructive';
    case 'superseded':
      return 'outline';
    default:
      return 'secondary';
  }
}

/** A produção só pode começar com o pacote vivo aceito. */
export function liberaProducao(handoff: HandoffFornecedor | null | undefined): boolean {
  if (!handoff) return true;
  return handoff.status === 'accepted';
}

/** Envio só é permitido enquanto o pedido não entrou em produção. */
export function podeEnviarHandoff(statusPedido: string): boolean {
  return [
    'draft',
    'pending',
    'waiting_approval',
    'escalated_to_board',
    'confirmed',
    'logistic',
  ].includes(statusPedido);
}

/** Decisão só existe enquanto o pacote aguarda resposta. */
export function podeDecidirHandoff(status: StatusHandoff | string): boolean {
  return status === 'sent';
}

const MOTIVOS_DIVERGENCIA = [
  { valor: 'quantidade', rotulo: 'Quantidade diferente do combinado' },
  { valor: 'cor', rotulo: 'Cor ou material diferente' },
  { valor: 'arte', rotulo: 'Arte não corresponde ao aprovado' },
  { valor: 'prazo', rotulo: 'Prazo inviável' },
  { valor: 'preco', rotulo: 'Preço diferente do combinado' },
  { valor: 'outro', rotulo: 'Outro motivo (descrever)' },
] as const;

export type MotivoDivergencia = (typeof MOTIVOS_DIVERGENCIA)[number]['valor'];

export const MOTIVOS_DIVERGENCIA_HANDOFF = MOTIVOS_DIVERGENCIA;

export function descreverDivergencia(
  motivos: readonly MotivoDivergencia[],
  observacao: string,
): string {
  const rotulos = motivos.map(
    (m) => MOTIVOS_DIVERGENCIA.find((item) => item.valor === m)?.rotulo ?? m,
  );
  const texto = observacao.trim();
  if (rotulos.length === 0) return texto;
  const prefixo = `Motivos: ${rotulos.join('; ')}.`;
  return texto === '' ? prefixo : `${prefixo} ${texto}`;
}

/** Regra do banco repetida no cliente só para habilitar/desabilitar o botão. */
export function notaDecisaoValida(
  status: StatusHandoff | string,
  motivos: readonly MotivoDivergencia[],
  observacao: string,
): boolean {
  if (status !== 'sent') return false;
  return descreverDivergencia(motivos, observacao).length >= 10;
}

/** Assinatura curta do hash, para exibir o que exatamente foi enviado. */
export function assinaturaPacote(hash: string | null | undefined): string {
  if (!hash) return '—';
  return hash.slice(0, 12);
}