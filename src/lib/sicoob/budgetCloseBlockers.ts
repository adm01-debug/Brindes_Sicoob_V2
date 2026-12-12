/**
 * PLB-43 - vocabulario da conciliacao tripla. O banco devolve os motivos de
 * bloqueio em codigo (migration 20261212240000); a tela mostra o rotulo.
 */
export interface BudgetCloseBlocker {
  motivo: string;
  pedidos: number;
  valor: number;
}

const ROTULOS_BLOQUEIO: Record<string, string> = {
  verba_divergente: 'Verba registrada diverge dos pedidos confirmados',
  pedido_entregue_sem_documento_fiscal: 'Pedido entregue sem documento fiscal',
  recebimento_parcial_sem_quitacao: 'Pedido entregue sem recebimento completo',
  pedido_concluido_sem_baixa_financeira: 'Pedido concluído sem baixa financeira',
};

export function rotuloBloqueio(motivo: string): string {
  return ROTULOS_BLOQUEIO[motivo] ?? motivo;
}

const ROTULOS_RECEBIMENTO: Record<string, string> = {
  sem_alocacao: 'Sem alocação',
  pendente: 'Não recebido',
  parcial: 'Recebido em parte',
  completo: 'Recebido',
};

export function rotuloRecebimento(estado: string | null | undefined): string {
  if (!estado) return '-';
  return ROTULOS_RECEBIMENTO[estado] ?? estado;
}

/**
 * A trava de fechamento (PLB-43) levanta ERRCODE 23514 com a marca na mensagem.
 * Detectar so o codigo pegaria outras violacoes de check constraint da RPC.
 */
export function isFechamentoBloqueado(
  error: { code?: string | null; message?: string | null } | null | undefined,
): boolean {
  if (!error) return false;
  return error.code === '23514' && (error.message ?? '').includes('pode ser encerrada');
}

export interface ConciliacaoResumo {
  pedidos: number;
  quitados: number;
  pendentes: number;
  valorPendente: number;
}

/**
 * Pedido quitado exige documento, pagamento e recebimento; o restante e
 * pendencia e o valor ainda nao pago mostra o tamanho do buraco.
 */
export function resumoConciliacao(
  rows:
    | Array<{
        quitado?: boolean | null;
        valor_pago?: number | null;
        total_amount?: number | null;
        valor_pendente?: number | null;
      }>
    | null
    | undefined,
): ConciliacaoResumo {
  const lista = rows ?? [];
  return lista.reduce<ConciliacaoResumo>(
    (acc, row) => {
      acc.pedidos += 1;
      if (row.quitado) {
        acc.quitados += 1;
      } else {
        acc.pendentes += 1;
        // Pendencia e o que falta pagar do pedido; parcela vencida ja contabilizada
        // em valor_pago nao pode aparecer duas vezes.
        acc.valorPendente +=
          row.valor_pago === undefined || row.total_amount === undefined
            ? Number(row.valor_pendente ?? 0)
            : Math.max(0, Number(row.total_amount ?? 0) - Number(row.valor_pago ?? 0));
      }
      return acc;
    },
    { pedidos: 0, quitados: 0, pendentes: 0, valorPendente: 0 },
  );
}