import { supabase } from "@/integrations/supabase/client";

const TABELA = "sicoob_technical_debt_snapshots";

/** Metricas medidas pelo painel. `menorMelhor` decide o sentido da tendencia. */
export const METRICAS_DE_DIVIDA = [
  { chave: "erros_typecheck", rotulo: "Erros de tipagem", menorMelhor: true },
  { chave: "warnings_eslint", rotulo: "Avisos de lint", menorMelhor: true },
  { chave: "cobertura_percentual", rotulo: "Cobertura de testes (%)", menorMelhor: false },
  { chave: "migrations_pendentes", rotulo: "Migrations pendentes", menorMelhor: true },
  { chave: "edges_inertes", rotulo: "Edge functions inertes", menorMelhor: true },
  { chave: "fichas_nao_iniciadas", rotulo: "Pendências não iniciadas", menorMelhor: true },
] as const;

export type MetricaDeDivida = (typeof METRICAS_DE_DIVIDA)[number]["chave"];

export interface FotoDeDivida {
  semana: string;
  metrica: MetricaDeDivida;
  valor: number;
  meta: number | null;
}

export type Tendencia = "melhorou" | "piorou" | "estavel" | "sem_referencia";

export interface SerieDaMetrica {
  metrica: MetricaDeDivida;
  rotulo: string;
  menorMelhor: boolean;
  atual: number | null;
  anterior: number | null;
  meta: number | null;
  variacao: number | null;
  tendencia: Tendencia;
  /** Historico do mais antigo para o mais recente, para o grafico. */
  historico: { semana: string; valor: number }[];
}

/** Segunda-feira da semana de uma data, em UTC — a chave da fotografia semanal. */
export function semanaDe(data: Date): string {
  const d = new Date(Date.UTC(data.getUTCFullYear(), data.getUTCMonth(), data.getUTCDate()));
  const dia = d.getUTCDay(); // 0 = domingo
  const deslocamento = dia === 0 ? -6 : 1 - dia;
  d.setUTCDate(d.getUTCDate() + deslocamento);
  return d.toISOString().slice(0, 10);
}

/**
 * Compara a ultima fotografia com a anterior. Variacao de zero e "estavel";
 * sem historico suficiente nao ha tendencia a afirmar.
 */
export function classificarTendencia(
  atual: number | null,
  anterior: number | null,
  menorMelhor: boolean,
): Tendencia {
  if (atual === null || anterior === null) return "sem_referencia";
  if (atual === anterior) return "estavel";
  const caiu = atual < anterior;
  return caiu === menorMelhor ? "melhorou" : "piorou";
}

/** Agrupa as fotos por metrica, em ordem cronologica, calculando a tendencia. */
export function montarSeries(fotos: FotoDeDivida[]): SerieDaMetrica[] {
  return METRICAS_DE_DIVIDA.map(({ chave, rotulo, menorMelhor }) => {
    const daMetrica = fotos
      .filter((f) => f.metrica === chave)
      .sort((a, b) => a.semana.localeCompare(b.semana));
    const ultima = daMetrica[daMetrica.length - 1];
    const penultima = daMetrica[daMetrica.length - 2];
    const atual = ultima?.valor ?? null;
    const anterior = penultima?.valor ?? null;
    return {
      metrica: chave,
      rotulo,
      menorMelhor,
      atual,
      anterior,
      meta: ultima?.meta ?? null,
      variacao: atual !== null && anterior !== null ? atual - anterior : null,
      tendencia: classificarTendencia(atual, anterior, menorMelhor),
      historico: daMetrica.map((f) => ({ semana: f.semana, valor: f.valor })),
    };
  });
}

export const technicalDebtService = {
  async listarSemanas(limite = 26): Promise<FotoDeDivida[]> {
    const { data, error } = await supabase
      .from(TABELA as never)
      .select("semana, metrica, valor, meta" as never)
      .order("semana", { ascending: false })
      .limit(limite * METRICAS_DE_DIVIDA.length);
    if (error) throw error;
    return (data ?? []) as unknown as FotoDeDivida[];
  },

  /** Grava a fotografia da semana. Upsert por (semana, metrica): refazer nao duplica. */
  async registrar(foto: FotoDeDivida): Promise<void> {
    const { error } = await supabase
      .from(TABELA as never)
      .upsert(
        { semana: foto.semana, metrica: foto.metrica, valor: foto.valor, meta: foto.meta, origem: "manual" } as never,
        { onConflict: "semana,metrica" } as never,
      );
    if (error) throw error;
  },
};
