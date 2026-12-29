// EDG-43: o que o monitor concluiu numa execucao. Isolado do handler para poder
// ser testado sem subir Deno.serve nem falsificar o Supabase.
//
// A razao de existir: um monitor que so grava quando alerta e indistinguivel de
// um monitor quebrado. Cada execucao grava uma linha — inclusive as que nao
// acharam nada e as que falharam ao ler a telemetria.

export const JANELA_MINUTOS = 5;
export const LIMITE_ERROS = 10;

export type GatilhoMonitor = "cron" | "manual";

export type ResultadoVerificacao = {
  trigger: GatilhoMonitor;
  triggeredBy: string | null;
  windowMinutes: number;
  errorCount: number;
  threshold: number;
  deveAlertar: boolean;
  errorMessage: string | null;
};

export function avaliarVerificacao(entrada: {
  trigger: GatilhoMonitor;
  triggeredBy: string | null;
  errorCount: number | null | undefined;
  falhaTelemetria?: string | null;
}): ResultadoVerificacao {
  const erro = entrada.falhaTelemetria ?? null;
  const contagem = erro === null ? Math.max(0, entrada.errorCount ?? 0) : 0;
  return {
    trigger: entrada.trigger,
    triggeredBy: entrada.trigger === "cron" ? null : entrada.triggeredBy,
    windowMinutes: JANELA_MINUTOS,
    errorCount: contagem,
    threshold: LIMITE_ERROS,
    deveAlertar: erro === null && contagem >= LIMITE_ERROS,
    errorMessage: erro,
  };
}

export function linhaDoHistorico(r: ResultadoVerificacao, entregues: number) {
  return {
    trigger: r.trigger,
    triggered_by: r.triggeredBy,
    window_minutes: r.windowMinutes,
    error_count: r.errorCount,
    threshold: r.threshold,
    alerted: r.deveAlertar && entregues > 0,
    notified_count: Math.max(0, entregues),
    error_message: r.errorMessage,
  };
}
