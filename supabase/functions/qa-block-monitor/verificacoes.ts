// Regras puras do qa-block-monitor (sem Deno, rede ou banco) para serem testadas
// pelo Vitest com o mesmo arquivo que a edge executa.

export const JANELA_ERROS_MS = 5 * 60 * 1000;
export const TELEMETRIA_OFFLINE_MS = 10 * 60 * 1000;
/** Mesmo limite do error-monitor (QA-62): o aviso de erro nao e duplicado aqui. */
export const LIMITE_ERROS_NA_JANELA = 10;
export const DEDUPE_ALERTA_MS = 60 * 60 * 1000;
export const RETENCAO_HISTORICO_DIAS = 30;

export type TipoBloco = "ERROR_SPIKE" | "RLS_VIOLATION" | "TELEMETRY_OFFLINE";

export interface Bloco {
  type: TipoBloco;
  count?: number;
  message: string;
}

export interface Medicoes {
  /** query_telemetry com severity = 'error' na janela de 5 min. */
  erros: number;
  /** query_telemetry com is_rls_violation = true na janela de 5 min. */
  violacoesRls: number;
  /** created_at da linha mais recente de query_telemetry; null se a tabela estiver vazia. */
  ultimaTelemetriaEm: string | null;
  agora: number;
}

export function avaliarBlocos(m: Medicoes): Bloco[] {
  const blocos: Bloco[] = [];

  if (m.erros >= LIMITE_ERROS_NA_JANELA) {
    blocos.push({
      type: "ERROR_SPIKE",
      count: m.erros,
      message: `${m.erros} erros de consulta nos últimos 5 min (limite ${LIMITE_ERROS_NA_JANELA})`,
    });
  }

  if (m.violacoesRls > 0) {
    blocos.push({
      type: "RLS_VIOLATION",
      count: m.violacoesRls,
      message: "Violações de RLS (possível vazamento) detectadas nos últimos 5 min",
    });
  }

  const ultima = m.ultimaTelemetriaEm ? new Date(m.ultimaTelemetriaEm).getTime() : NaN;
  if (Number.isNaN(ultima) || m.agora - ultima > TELEMETRIA_OFFLINE_MS) {
    blocos.push({
      type: "TELEMETRY_OFFLINE",
      message: "Telemetria sem novos registros há mais de 10 minutos",
    });
  }

  return blocos;
}

/**
 * O ERROR_SPIKE ja gera aviso no error-monitor, entao so entra no historico.
 * RLS_VIOLATION avisa sempre (imediato); TELEMETRY_OFFLINE respeita 1 h de dedupe.
 */
export function blocosParaNotificar(
  blocos: Bloco[],
  tiposJaAvisadosNaJanela: ReadonlySet<string>,
): Bloco[] {
  return blocos.filter((b) => {
    if (b.type === "RLS_VIOLATION") return true;
    if (b.type === "TELEMETRY_OFFLINE") return !tiposJaAvisadosNaJanela.has(b.type);
    return false;
  });
}

/** Texto do aviso: so tipo e contagem, nunca dado de cliente. */
export function montarAviso(b: Bloco): { title: string; message: string; type: string; category: string } {
  if (b.type === "RLS_VIOLATION") {
    return {
      title: "Violação de RLS detectada",
      message: `${b.count ?? 0} violações de RLS nos últimos 5 minutos. Abra a telemetria para investigar.`,
      type: "error",
      category: "security",
    };
  }
  return {
    title: "Telemetria parada",
    message: "A telemetria não registra eventos há mais de 10 minutos. Abra a telemetria para investigar.",
    type: "warning",
    category: "system",
  };
}
