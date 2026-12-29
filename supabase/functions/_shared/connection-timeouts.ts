// SSOT for per-connection-type timeouts. Shared between `connection-tester`
// (manual) and `connections-auto-test` (cron). Keeps defaults realistic per
// destination latency profile and clamps user-provided overrides.
export type ConnectionType = "supabase" | "n8n" | "mcp" | "webhook_outbound";

/**
 * Per-type defaults (ms). Tuned to real-world latency expectations.
 *
 * `supabase` era 6000ms, mas medido em produção (394 testes de
 * `connection_test_history`): p50 3039ms, p90 5169ms, p99 5940ms, máx 6004ms.
 * Todos os 394 passaram — a latência é legítima (a mesma URL responde 401 em
 * 195ms de outra rede; o round-trip do cron é o gargalo). Com teto em 6000ms a
 * margem sobre o p99 era de 60ms, e qualquer oscilação virava "conexão com
 * erro", abrindo incidente com admin depois de 30min de janela. 12000ms dá
 * ~2x o p99 e continua abaixo do limite do provedor.
 */
export const DEFAULT_TIMEOUTS_MS: Record<ConnectionType, number> = {
  supabase: 12000,          // PostgREST direto; p99 real medido = 5940ms
  n8n: 10000,               // automação self-hosted, médio
  mcp: 8000,                // chamada interna ao próprio backend
  webhook_outbound: 15000,  // webhooks arbitrários de terceiros
};

export const MIN_TIMEOUT_MS = 1000;
export const MAX_TIMEOUT_MS = 30000;

/**
 * Resolve o timeout efetivo para um teste:
 * - Sem override: usa o default por tipo (fallback 10s).
 * - Com override: aplica clamp em [MIN, MAX] para evitar abuso.
 */
export function resolveTimeout(type: ConnectionType, override?: number | null): number {
  const base = DEFAULT_TIMEOUTS_MS[type] ?? 10000;
  if (override == null || !Number.isFinite(override)) return base;
  return Math.max(MIN_TIMEOUT_MS, Math.min(MAX_TIMEOUT_MS, Math.round(override)));
}
