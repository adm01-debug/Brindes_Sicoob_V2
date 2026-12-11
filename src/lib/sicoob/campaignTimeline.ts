/**
 * PLB-13 / SIC-031: cronograma regressivo da campanha institucional.
 *
 * Nao existe, em nenhuma migration do sistema, um prazo de producao ou
 * transporte configuravel por categoria de produto (ver auditoria da
 * PLB-58, BLOQUEADA_EXTERNA). Por isso o prazo de preparo (arte + producao +
 * transporte) e um campo que o proprio responsavel da campanha informa ao
 * criar/editar a campanha (`prazo_preparo_dias`), e esta funcao so calcula
 * se a janela entre hoje e a data limite de recebimento ainda comporta esse
 * prazo — sem inventar uma regra fiscal ou logistica fixa.
 */

export type CampaignFeasibility = 'sem_prazo' | 'viavel' | 'apertado' | 'inviavel';

export interface CampaignTimelineResult {
  feasibility: CampaignFeasibility;
  diasRestantes: number | null;
  diasFolga: number | null;
}

const ALERTA_APERTADO_DIAS = 3;

function parseDataLocal(data: string): Date {
  const [ano, mes, dia] = data.split('-').map(Number);
  return new Date(ano ?? 1970, (mes ?? 1) - 1, dia ?? 1);
}

function diferencaEmDias(de: Date, ate: Date): number {
  const MS_POR_DIA = 24 * 60 * 60 * 1000;
  const inicio = new Date(de.getFullYear(), de.getMonth(), de.getDate());
  const fim = new Date(ate.getFullYear(), ate.getMonth(), ate.getDate());
  return Math.round((fim.getTime() - inicio.getTime()) / MS_POR_DIA);
}

/**
 * @param dataLimiteRecebimento data limite para o brinde chegar (YYYY-MM-DD); null = sem limite definido.
 * @param prazoPreparoDias quantos dias o responsavel estimou para arte+producao+transporte; null = nao informado.
 * @param hoje data de referencia (injetavel para teste).
 */
export function calcularViabilidadeCampanha(
  dataLimiteRecebimento: string | null,
  prazoPreparoDias: number | null,
  hoje: Date = new Date(),
): CampaignTimelineResult {
  if (!dataLimiteRecebimento || !prazoPreparoDias) {
    return { feasibility: 'sem_prazo', diasRestantes: null, diasFolga: null };
  }

  const diasRestantes = diferencaEmDias(hoje, parseDataLocal(dataLimiteRecebimento));
  const diasFolga = diasRestantes - prazoPreparoDias;

  if (diasFolga < 0) {
    return { feasibility: 'inviavel', diasRestantes, diasFolga };
  }
  if (diasFolga <= ALERTA_APERTADO_DIAS) {
    return { feasibility: 'apertado', diasRestantes, diasFolga };
  }
  return { feasibility: 'viavel', diasRestantes, diasFolga };
}

export function rotuloViabilidade(feasibility: CampaignFeasibility): string {
  switch (feasibility) {
    case 'sem_prazo':
      return 'Informe a data limite e o prazo de preparo para calcular';
    case 'viavel':
      return 'Prazo confortavel';
    case 'apertado':
      return 'Prazo apertado';
    case 'inviavel':
      return 'Inviavel no prazo informado';
    default:
      return feasibility;
  }
}