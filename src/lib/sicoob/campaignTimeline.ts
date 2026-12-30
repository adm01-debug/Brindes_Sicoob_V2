/**
 * Cronograma de campanha PLC-62 / PLB-15.
 *
 * O prazo do cliente e o unico dado firme. Por isso o calculo anda de tras
 * para frente: o transporte termina no limite e cada marco anterior termina
 * onde o seguinte comeca. Assim o atraso aparece no inicio do marco, nao no
 * fim — producao que termina em dia pode ja ter comecado tarde.
 */

export type MarcoCampanha = 'arte' | 'autorizacao' | 'producao' | 'transporte';

/** Ordem em que os marcos acontecem, do primeiro para o ultimo. */
export const MARCOS_DA_CAMPANHA: readonly MarcoCampanha[] = [
  'arte',
  'autorizacao',
  'producao',
  'transporte',
];

export type DuracaoDosMarcos = Record<MarcoCampanha, number>;

export interface MarcoCalculado {
  marco: MarcoCampanha;
  /** Data de inicio em AAAA-MM-DD. */
  inicio: string;
  /** Data de fim em AAAA-MM-DD. */
  fim: string;
  /** O inicio deste marco ja passou de hoje. */
  atrasado: boolean;
}

export interface CronogramaDaCampanha {
  marcos: MarcoCalculado[];
  /** Marcos cujo inicio ja passou. */
  atrasados: MarcoCampanha[];
  /** Primeiro marco que ainda nao comecou; null quando nada cabe. */
  proximaAcao: MarcoCampanha | null;
  /** Nem o transporte cabe no prazo. */
  inviavel: boolean;
}

const ROTULOS: Record<MarcoCampanha, string> = {
  arte: 'Arte',
  autorizacao: 'Autorizacao',
  producao: 'Producao',
  transporte: 'Transporte',
};

export function rotuloMarco(marco: MarcoCampanha): string {
  return ROTULOS[marco] ?? '';
}

function paraTexto(data: Date): string {
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${data.getFullYear()}-${mes}-${dia}`;
}

/** Interpreta AAAA-MM-DD no fuso local, sem deslocamento de UTC. */
function paraData(texto: string): Date | null {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto.trim());
  if (!partes) return null;
  const ano = Number(partes[1]);
  const mes = Number(partes[2]) - 1;
  const dia = Number(partes[3]);
  const data = new Date(ano, mes, dia);
  return Number.isNaN(data.getTime()) ? null : data;
}

function somarDias(data: Date, dias: number): Date {
  const copia = new Date(data.getTime());
  copia.setDate(copia.getDate() + dias);
  return copia;
}

function diaDeHoje(hoje: Date): Date {
  return new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
}

export function calcularCronogramaDaCampanha(
  dataLimite: string | null | undefined,
  duracoes: DuracaoDosMarcos,
  hoje: Date = new Date(),
): CronogramaDaCampanha {
  const vazio: CronogramaDaCampanha = {
    marcos: [],
    atrasados: [],
    proximaAcao: null,
    inviavel: false,
  };
  if (!dataLimite) return vazio;
  const limite = paraData(dataLimite);
  if (!limite) return vazio;

  const referencia = diaDeHoje(hoje);
  const marcos: MarcoCalculado[] = [];
  let fim = limite;

  for (let i = MARCOS_DA_CAMPANHA.length - 1; i >= 0; i -= 1) {
    const marco = MARCOS_DA_CAMPANHA[i] as MarcoCampanha;
    const duracao = Math.max(0, duracoes[marco] ?? 0);
    const inicio = somarDias(fim, -duracao);
    marcos.unshift({
      marco,
      inicio: paraTexto(inicio),
      fim: paraTexto(fim),
      atrasado: inicio.getTime() < referencia.getTime(),
    });
    fim = inicio;
  }

  const atrasados = marcos.filter((m) => m.atrasado).map((m) => m.marco);
  const primeiro = marcos.find((m) => !m.atrasado)?.marco ?? null;
  const transporte = marcos[marcos.length - 1] as MarcoCalculado | undefined;

  return {
    marcos,
    atrasados,
    proximaAcao: primeiro,
    inviavel: Boolean(transporte?.atrasado),
  };
}

/** Situacao da campanha contra o prazo de recebimento. */
export type ViabilidadeCampanha = 'sem_prazo' | 'viavel' | 'apertado' | 'inviavel';

export interface ViabilidadeCampanhaResultado {
  feasibility: ViabilidadeCampanha;
  /** Dias entre hoje e a data limite; null sem data. */
  diasRestantes: number | null;
  /** Dias restantes menos o prazo de preparo; negativo ja estourou. */
  diasFolga: number | null;
}

const ROTULOS_VIABILIDADE: Record<ViabilidadeCampanha, string> = {
  sem_prazo: 'Informe a data limite e o prazo de preparo',
  viavel: 'Prazo confortavel',
  apertado: 'Prazo apertado',
  inviavel: 'Inviavel no prazo',
};

export function rotuloViabilidade(viabilidade: ViabilidadeCampanha): string {
  return ROTULOS_VIABILIDADE[viabilidade] ?? '';
}

/** Folga de ate 3 dias ainda da, mas sem margem para imprevisto. */
const FOLGA_APERTADA = 3;

export function calcularViabilidadeCampanha(
  dataLimite: string | null | undefined,
  prazoPreparoDias: number | null | undefined,
  hoje: Date = new Date(),
): ViabilidadeCampanhaResultado {
  const limite = dataLimite ? paraData(dataLimite) : null;
  if (!limite || prazoPreparoDias === null || prazoPreparoDias === undefined) {
    return { feasibility: 'sem_prazo', diasRestantes: null, diasFolga: null };
  }
  const referencia = diaDeHoje(hoje);
  const umDia = 24 * 60 * 60 * 1000;
  const diasRestantes = Math.round((limite.getTime() - referencia.getTime()) / umDia);
  const diasFolga = diasRestantes - Math.max(0, prazoPreparoDias);
  if (diasFolga < 0) {
    return { feasibility: 'inviavel', diasRestantes, diasFolga };
  }
  return {
    feasibility: diasFolga <= FOLGA_APERTADA ? 'apertado' : 'viavel',
    diasRestantes,
    diasFolga,
  };
}
