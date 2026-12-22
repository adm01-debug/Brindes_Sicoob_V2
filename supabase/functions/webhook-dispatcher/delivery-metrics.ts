// VAR-114: o painel /admin/observability (useAppHealth) le
// public.webhook_delivery_metrics, mas nenhuma edge function gravava ali —
// os KPIs ficavam permanentemente zerados. Este helper e o unico escritor:
// chamado a cada tentativa de entrega do webhook-dispatcher.
//
// Best-effort de proposito: telemetria nunca pode derrubar a entrega. Falha
// de insert vira log estruturado e a entrega segue.

export type MetricaEntrega = {
  request_id: string;
  source: string;
  event_type: string | null;
  endpoint: string | null;
  http_status: number | null;
  duration_ms: number | null;
  attempt: number;
  success: boolean;
  error_class?: string | null;
  error_message?: string | null;
  payload_bytes?: number | null;
};

/** Classifica o erro para agrupar no dashboard. */
export function classificarErro(erro: unknown): string | null {
  if (!erro) return null;
  const nome = erro instanceof Error ? erro.name : '';
  const msg = erro instanceof Error ? erro.message : String(erro);
  if (nome === 'AbortError' || /timeout|timed out/i.test(msg)) return 'TimeoutError';
  if (/401|403|unauthor|forbidden/i.test(msg)) return 'AuthError';
  if (/429|rate limit/i.test(msg)) return 'RateLimitError';
  if (/ENOTFOUND|ECONNREFUSED|network|fetch failed/i.test(msg)) return 'NetworkError';
  return nome || 'Error';
}

/**
 * Grava uma linha em webhook_delivery_metrics. `direction` e sempre
 * 'outbound' aqui: o dispatcher so conhece entregas de saida.
 */
export async function registrarMetricaDeEntrega(
  // deno-lint-ignore no-explicit-any
  client: { from: (t: string) => any },
  metrica: MetricaEntrega,
): Promise<void> {
  try {
    const { error } = await client.from('webhook_delivery_metrics').insert({
      request_id: metrica.request_id,
      direction: 'outbound',
      source: metrica.source,
      event_type: metrica.event_type,
      endpoint: metrica.endpoint,
      http_status: metrica.http_status,
      duration_ms: metrica.duration_ms,
      attempt: metrica.attempt,
      success: metrica.success,
      error_class: metrica.error_class ?? null,
      error_message: metrica.error_message ? metrica.error_message.slice(0, 1000) : null,
      payload_bytes: metrica.payload_bytes ?? null,
    });
    if (error) {
      console.warn('[webhook-dispatcher] metrica nao gravada:', error.message);
    }
  } catch (err) {
    console.warn(
      '[webhook-dispatcher] metrica nao gravada:',
      err instanceof Error ? err.message : String(err),
    );
  }
}
