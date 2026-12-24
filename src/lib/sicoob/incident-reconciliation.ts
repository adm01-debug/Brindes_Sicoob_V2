/**
 * SIC-133 — reconciliação financeira das ocorrências.
 *
 * A baixa por item (`sicoob_order_item_incident_outcomes`) guarda quanto de
 * cada item foi afetado e com qual solução, mas o valor só aparecia na aba do
 * pedido. Consequência real: o gestor não sabia quanto do faturamento do mês
 * voltou como crédito/reembolso, nem quanto ainda estava pendente de
 * reposição — a avaria ficava "sem dono" no financeiro.
 *
 * Aqui ficam as regras de leitura. Três distinções que a tela precisa fazer e
 * que um simples `SUM` erraria:
 *
 * 1. **Dinheiro de volta** (`credito`, `reembolso`) é saída de caixa.
 * 2. **Reposição e coleta** custam mercadoria e frete, mas não devolvem
 *    dinheiro ao cooperado — não podem entrar no mesmo total.
 * 3. **Baixa revogada** (`ativo = false`) já foi desfeita e não conta.
 */

export type IncidentSolution = 'reposicao' | 'coleta' | 'credito' | 'reembolso' | 'sem_acao';

export interface IncidentOutcomeRow {
  order_id: string;
  solucao: IncidentSolution;
  valor_afetado: number;
  quantidade: number;
  ativo: boolean;
  created_at: string;
}

export interface Reconciliacao {
  /** Devolução em dinheiro: crédito + reembolso. */
  devolucao: number;
  /** Custo sem devolução de dinheiro: reposição + coleta. */
  reposicao: number;
  /** Ocorrências sem desfecho financeiro. */
  semAcao: number;
  /** Total afetado ativo (todas as soluções). */
  totalAfetado: number;
  /** Quantas baixas foram revogadas e por isso ficaram de fora. */
  revogadas: number;
  unidades: number;
  pedidos: number;
}

const DEVOLUCAO = new Set<IncidentSolution>(['credito', 'reembolso']);
const REPOSICAO = new Set<IncidentSolution>(['reposicao', 'coleta']);

const numero = (v: unknown): number => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};

const centavos = (v: number) => Math.round(v * 100) / 100;

export function reconciliar(rows: IncidentOutcomeRow[]): Reconciliacao {
  let devolucao = 0;
  let reposicao = 0;
  let semAcao = 0;
  let unidades = 0;
  let revogadas = 0;
  const pedidos = new Set<string>();

  for (const row of rows) {
    if (!row.ativo) {
      revogadas += 1;
      continue;
    }
    const valor = numero(row.valor_afetado);
    const qtd = numero(row.quantidade);

    if (DEVOLUCAO.has(row.solucao)) devolucao += valor;
    else if (REPOSICAO.has(row.solucao)) reposicao += valor;
    else semAcao += valor;

    unidades += qtd;
    pedidos.add(row.order_id);
  }

  return {
    devolucao: centavos(devolucao),
    reposicao: centavos(reposicao),
    semAcao: centavos(semAcao),
    totalAfetado: centavos(devolucao + reposicao + semAcao),
    revogadas,
    unidades,
    pedidos: pedidos.size,
  };
}

/**
 * Percentual do faturamento que voltou. Devolve `null` quando não há
 * faturamento — taxa sobre zero seria infinita e o painel mostraria "∞%".
 */
export function taxaDevolucao(devolucao: number, faturamento: number): number | null {
  if (!Number.isFinite(faturamento) || faturamento <= 0) return null;
  return centavos((devolucao / faturamento) * 100);
}

export type Faixa = 'ok' | 'atencao' | 'critico';

/**
 * Faixa de alerta. Acima de 2% de devolução já é motivo de conversa: brinde
 * personalizado com devolução frequente é prejuízo de produção, não ruído.
 */
export function faixaDevolucao(percentual: number | null): Faixa {
  if (percentual === null) return 'ok';
  if (percentual >= 5) return 'critico';
  if (percentual >= 2) return 'atencao';
  return 'ok';
}

/** Uma linha por solução, para o gráfico — sempre com as cinco, zero inclusive. */
export function porSolucao(rows: IncidentOutcomeRow[]): Array<{ solucao: IncidentSolution; valor: number }> {
  const mapa = new Map<IncidentSolution, number>();
  for (const row of rows) {
    if (!row.ativo) continue;
    mapa.set(row.solucao, (mapa.get(row.solucao) ?? 0) + numero(row.valor_afetado));
  }
  return (['reposicao', 'coleta', 'credito', 'reembolso', 'sem_acao'] as IncidentSolution[]).map((solucao) => ({
    solucao,
    valor: centavos(mapa.get(solucao) ?? 0),
  }));
}
