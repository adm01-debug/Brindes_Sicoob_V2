/**
 * EDG-56: politica de entrega do `webhook-dispatcher`, extraida do handler.
 *
 * O comportamento que protege o sistema — quantas tentativas, com que espera, e
 * quando um webhook e desligado pelo circuit breaker — estava dentro de um
 * `Deno.serve` inline, sem teste. Uma regressao ali derruba integracao de
 * cliente em silencio (ou desliga webhook saudavel por engano).
 */

export const CIRCUIT_BREAKER_THRESHOLD = 5;
export const DEFAULT_MAX_ATTEMPTS = 3;
export const DEFAULT_BACKOFF_SECONDS = [5, 30, 120];
/** Teto de tentativas independente da configuracao do webhook. */
export const MAX_ALLOWED_ATTEMPTS = 5;

export interface RetryPolicy {
  attempts: number;
  backoffSeconds: number[];
}

/**
 * Le `retry_policy` do webhook com saneamento: valor ausente, negativo ou
 * absurdo nunca resulta em zero tentativas (o webhook nao entregaria nada) nem
 * em espera arbitrariamente longa.
 */
export function resolveRetryPolicy(raw: unknown): RetryPolicy {
  const policy = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const declared = Number(policy.max_attempts ?? DEFAULT_MAX_ATTEMPTS);
  const attempts = Number.isFinite(declared)
    ? Math.max(1, Math.min(MAX_ALLOWED_ATTEMPTS, Math.trunc(declared)))
    : DEFAULT_MAX_ATTEMPTS;

  const declaredBackoff = policy.backoff_seconds;
  const backoffSeconds = Array.isArray(declaredBackoff)
    ? declaredBackoff
      .map((value) => Number(value))
      .filter((value) => Number.isFinite(value) && value >= 0 && value <= 3600)
    : [];

  return {
    attempts,
    backoffSeconds: backoffSeconds.length > 0 ? backoffSeconds : [...DEFAULT_BACKOFF_SECONDS],
  };
}

/**
 * Espera antes da proxima tentativa. `attempt` e a tentativa que acabou de
 * falhar (1-based). Quando a lista e menor que o numero de tentativas, repete a
 * ultima espera declarada.
 */
export function backoffDelayMs(policy: RetryPolicy, failedAttempt: number): number {
  const { backoffSeconds } = policy;
  const index = Math.max(0, failedAttempt - 1);
  const seconds = backoffSeconds[index] ?? backoffSeconds[backoffSeconds.length - 1] ?? 30;
  return seconds * 1000;
}

export interface BreakerInput {
  active: boolean;
  consecutiveFailures: number | null | undefined;
  /** Replay nao desliga o webhook: e um teste de entrega, nao trafego real. */
  isReplay: boolean;
}

export interface BreakerDecision {
  consecutiveFailures: number;
  autoDisable: boolean;
}

/**
 * Circuit breaker: desliga depois de `CIRCUIT_BREAKER_THRESHOLD` falhas
 * consecutivas. Webhook ja inativo nao "desliga de novo" — atualizar
 * `auto_disabled_at` toda rodada apagaria quando ele caiu de verdade.
 */
export function decideBreaker(input: BreakerInput): BreakerDecision {
  const consecutiveFailures = (input.consecutiveFailures ?? 0) + 1;
  const autoDisable = !input.isReplay
    && input.active
    && consecutiveFailures >= CIRCUIT_BREAKER_THRESHOLD;
  return { consecutiveFailures, autoDisable };
}

/** Motivo gravado quando o breaker desliga o webhook. */
export function breakerReason(consecutiveFailures: number): string {
  return `${consecutiveFailures} falhas consecutivas (circuit breaker)`;
}

/** Corpo enviado ao destino; `test` so no modo de teste do portal. */
export function buildDeliveryBody(input: {
  event: string;
  payload: unknown;
  timestamp: string;
  testMode?: boolean;
}): string {
  const body: Record<string, unknown> = {
    event: input.event,
    timestamp: input.timestamp,
    data: input.payload ?? null,
  };
  if (input.testMode) body.test = true;
  return JSON.stringify(body);
}

/**
 * Cabecalhos da entrega. `signature` ausente e comportamento explicito: o
 * webhook nao declarou `secret_ref`.
 */
export function buildDeliveryHeaders(input: {
  event: string;
  webhookId: string;
  attempt?: number;
  signature?: string | null;
  testMode?: boolean;
}): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "User-Agent": input.testMode
      ? "PromoGifts-Webhooks/1.0 (test)"
      : "PromoGifts-Webhooks/1.0",
    "X-Event": input.event,
    "X-Webhook-Id": input.webhookId,
  };
  if (input.testMode) headers["X-Test-Mode"] = "1";
  if (typeof input.attempt === "number") headers["X-Delivery-Attempt"] = String(input.attempt);
  if (input.signature) headers["X-Signature-256"] = `sha256=${input.signature}`;
  return headers;
}