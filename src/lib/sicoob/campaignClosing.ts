/**
 * PLA-T090: leitura do fechamento de campanha distribuida.
 *
 * O calculo mora no banco (`sicoob_campaign_distribution_closing`), porque
 * depende de distribuicao por destino, lote de producao e desfecho financeiro
 * da ocorrencia. Aqui so existe o resumo de tela — o que o cabecalho mostra e o
 * que impede encerrar a campanha.
 */

export interface CampaignClosingRow {
  pa_id: string | null;
  pa_nome: string | null;
  order_item_id: string;
  product_name: string;
  quantity: number;
  distributed: number;
  in_production: number;
  produced: number;
  rejected: number;
  incident_quantity: number;
  credit_quantity: number;
  refund_quantity: number;
  replacement_quantity: number;
  incident_value: number;
  credit_value: number;
  refund_value: number;
  pendente_distribuicao: number;
  fecha_em_quantidade: boolean;
}

export interface CampaignClosingSummary {
  destinos: number;
  itens: number;
  valor_planejado: number;
  valor_perdido: number;
  valor_creditado: number;
  valor_reembolsado: number;
  itens_em_aberto: number;
  pode_encerrar: boolean;
  motivo_bloqueio: string | null;
}

const moeda = (valor: number) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Quanto do valor perdido voltou como credito ou reembolso ao cooperado. */
export function valorRecuperado(summary: CampaignClosingSummary): number {
  return summary.valor_creditado + summary.valor_reembolsado;
}

/** Perda liquida: o que saiu do orcamento da campanha sem contrapartida. */
export function perdaLiquida(summary: CampaignClosingSummary): number {
  return Math.max(0, summary.valor_perdido - valorRecuperado(summary));
}

/**
 * O que falta para encerrar, em uma frase. Sem pendencia e sem bloqueio quando a
 * campanha ja pode ser encerrada.
 */
export function motivoPendencia(summary: CampaignClosingSummary): string | null {
  if (summary.motivo_bloqueio) return summary.motivo_bloqueio;
  if (summary.itens === 0) return 'A campanha ainda não tem pedido vinculado.';
  return null;
}

/** Agrupa o extrato por destino para o resumo por PA. */
export function agruparPorDestino(rows: CampaignClosingRow[]) {
  const porDestino = new Map<string, { pa_nome: string; quantidade: number; pendente: number; perdido: number }>();
  for (const row of rows) {
    const chave = row.pa_id ?? 'sem-destino';
    const atual = porDestino.get(chave) ?? {
      pa_nome: row.pa_nome ?? 'Sem destino definido',
      quantidade: 0,
      pendente: 0,
      perdido: 0,
    };
    atual.quantidade += row.distributed;
    atual.pendente += row.pendente_distribuicao;
    atual.perdido += row.incident_value;
    porDestino.set(chave, atual);
  }
  return [...porDestino.entries()]
    .map(([chave, dados]) => ({ paId: chave, ...dados }))
    .sort((a, b) => a.pa_nome.localeCompare(b.pa_nome, 'pt-BR'));
}

/** Linha do extrato pronta para exibir, com o que aconteceu de fato. */
export function situacaoDaLinha(row: CampaignClosingRow): { rotulo: string; detalhe: string } {
  if (row.pendente_distribuicao > 0) {
    return { rotulo: 'Falta distribuir', detalhe: `${row.pendente_distribuicao} un. sem destino` };
  }
  if (row.in_production > 0) {
    return { rotulo: 'Em produção', detalhe: `${row.in_production} un. em lote aberto` };
  }
  if (row.incident_value > 0) {
    return { rotulo: 'Com perda', detalhe: `${moeda(row.incident_value)} afetados` };
  }
  return { rotulo: 'Fechado', detalhe: `${row.distributed} un. distribuídas` };
}

/** Texto do card de resumo. */
export function resumoEmTexto(summary: CampaignClosingSummary): string[] {
  const linhas = [
    `${summary.itens} item(ns) em ${summary.destinos} destino(s).`,
    `Planejado ${moeda(summary.valor_planejado)}; perda líquida ${moeda(perdaLiquida(summary))}.`,
  ];
  if (summary.valor_creditado > 0) linhas.push(`Creditado ao cooperado ${moeda(summary.valor_creditado)}.`);
  if (summary.valor_reembolsado > 0) linhas.push(`Reembolsado ${moeda(summary.valor_reembolsado)}.`);
  return linhas;
}
