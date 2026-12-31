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
/**
 * PLC-62 / PLB-15: marcos encadeados da campanha, contados de tras para frente.
 *
 * A viabilidade acima responde "o prazo total cabe?". Nao responde "o que vence
 * antes de que" -- e era isso que faltava: quando a arte atrasa, ninguem sabe
 * qual etapa seguinte ja estourou, e o atraso so aparece quando o evento esta
 * em cima. Cada marco tem duracao propria definida pelo responsavel da
 * campanha; nao existe prazo fixo por categoria (mesmo motivo de PLB-58).
 */
export type MarcoCampanha = 'arte' | 'autorizacao' | 'producao' | 'transporte';

export interface DuracaoDosMarcos {
  arte: number;
  autorizacao: number;
  producao: number;
  transporte: number;
}

export interface MarcoCalculado {
  marco: MarcoCampanha;
  /** Quando a etapa tem de comecar (YYYY-MM-DD). */
  inicio: string;
  /** Quando a etapa tem de terminar (YYYY-MM-DD). */
  fim: string;
  /**
   * A etapa ja devia ter comecado. O atraso e do INICIO, nao do fim: producao
   * comecar hoje para terminar depois da data limite continua inviavel mesmo
   * que o fim esteja no futuro -- e o que o prazo total ja dizia (acima).
   */
  atrasado: boolean;
}

export interface CronogramaDaCampanha {
  marcos: MarcoCalculado[];
  /** Nenhuma etapa tem inicio futuro: comecar hoje nao entrega na data. */
  inviavel: boolean;
  /** Etapas cujo inicio ja passou. */
  atrasados: MarcoCampanha[];
  /** Primeira etapa ainda nao vencida -- a proxima acao. */
  proximaAcao: MarcoCampanha | null;
}

const ORDEM_DOS_MARCOS: MarcoCampanha[] = ['transporte', 'producao', 'autorizacao', 'arte'];
const MS_POR_DIA = 24 * 60 * 60 * 1000;

function formatarData(data: Date): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

function somarDias(data: Date, dias: number): Date {
  return new Date(data.getTime() + dias * MS_POR_DIA);
}

/** Marcos na ordem em que acontecem (arte -> transporte), contados a partir da data limite. */
export function calcularCronogramaDaCampanha(
  dataLimiteRecebimento: string | null,
  duracoes: DuracaoDosMarcos,
  hoje: Date = new Date(),
): CronogramaDaCampanha {
  if (!dataLimiteRecebimento) {
    return { marcos: [], inviavel: false, atrasados: [], proximaAcao: null };
  }

  const limite = parseDataLocal(dataLimiteRecebimento);
  const inicioHoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());

  let fim = limite;
  const invertido: MarcoCalculado[] = [];

  for (const marco of ORDEM_DOS_MARCOS) {
    const duracao = duracoes[marco];
    const inicio = somarDias(fim, -duracao);
    invertido.push({
      marco,
      inicio: formatarData(inicio),
      fim: formatarData(fim),
      atrasado: inicio.getTime() < inicioHoje.getTime(),
    });
    // A etapa anterior termina quando esta comeca.
    fim = inicio;
  }

  const marcos = invertido.reverse();
  const atrasados = marcos.filter((m) => m.atrasado).map((m) => m.marco);
  const proximo = marcos.find((m) => !m.atrasado);

  return {
    marcos,
    inviavel: atrasados.length === marcos.length,
    atrasados,
    proximaAcao: proximo?.marco ?? null,
  };
}

/** Rotulo humano de cada marco, para tela e aviso. */
export function rotuloMarco(marco: MarcoCampanha): string {
  const rotulos: Record<MarcoCampanha, string> = {
    arte: 'Arte e aprovação visual',
    autorizacao: 'Autorização e verba',
    producao: 'Produção',
    transporte: 'Transporte e entrega',
  };
  return rotulos[marco];
}
