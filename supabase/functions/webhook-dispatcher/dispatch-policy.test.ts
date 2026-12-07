import { assertEquals } from "jsr:@std/assert@1";
import {
  backoffDelayMs,
  breakerReason,
  buildDeliveryBody,
  buildDeliveryHeaders,
  CIRCUIT_BREAKER_THRESHOLD,
  decideBreaker,
  MAX_ALLOWED_ATTEMPTS,
  resolveRetryPolicy,
} from "./dispatch-policy.ts";

Deno.test("retry_policy aceita a configuracao do portal", () => {
  const policy = resolveRetryPolicy({ max_attempts: 4, backoff_seconds: [1, 2, 3, 4] });
  assertEquals(policy.attempts, 4);
  assertEquals(policy.backoffSeconds, [1, 2, 3, 4]);
});

Deno.test("retry_policy ausente cai no padrao de 3 tentativas", () => {
  const policy = resolveRetryPolicy(null);
  assertEquals(policy.attempts, 3);
  assertEquals(policy.backoffSeconds, [5, 30, 120]);
  assertEquals(resolveRetryPolicy(undefined).attempts, 3);
});

Deno.test("max_attempts 0 ou negativo nunca zera as tentativas", () => {
  assertEquals(resolveRetryPolicy({ max_attempts: 0 }).attempts, 1);
  assertEquals(resolveRetryPolicy({ max_attempts: -5 }).attempts, 1);
});

Deno.test("max_attempts acima do teto e limitado", () => {
  assertEquals(resolveRetryPolicy({ max_attempts: 99 }).attempts, MAX_ALLOWED_ATTEMPTS);
});

Deno.test("max_attempts nao numerico cai no padrao", () => {
  assertEquals(resolveRetryPolicy({ max_attempts: "muitas" }).attempts, 3);
});

Deno.test("backoff invalido na config vira a lista padrao", () => {
  assertEquals(
    resolveRetryPolicy({ max_attempts: 2, backoff_seconds: ["x", -1, 99999] }).backoffSeconds,
    [5, 30, 120],
  );
});

Deno.test("backoff por tentativa responde em ms e repete a ultima", () => {
  const policy = { attempts: 3, backoffSeconds: [5, 30, 120] };
  assertEquals(backoffDelayMs(policy, 1), 5000);
  assertEquals(backoffDelayMs(policy, 2), 30000);
  assertEquals(backoffDelayMs(policy, 3), 120000);
  assertEquals(backoffDelayMs(policy, 4), 120000);
});

Deno.test("breaker conta falhas e nao desliga antes do limite", () => {
  for (let failures = 0; failures < CIRCUIT_BREAKER_THRESHOLD - 1; failures++) {
    const decision = decideBreaker({ active: true, consecutiveFailures: failures, isReplay: false });
    assertEquals(decision.consecutiveFailures, failures + 1);
    assertEquals(decision.autoDisable, false);
  }
});

Deno.test("breaker desliga o webhook na quinta falha consecutiva", () => {
  const decision = decideBreaker({
    active: true,
    consecutiveFailures: CIRCUIT_BREAKER_THRESHOLD - 1,
    isReplay: false,
  });
  assertEquals(decision.consecutiveFailures, CIRCUIT_BREAKER_THRESHOLD);
  assertEquals(decision.autoDisable, true);
  assertEquals(breakerReason(decision.consecutiveFailures), "5 falhas consecutivas (circuit breaker)");
});

Deno.test("breaker nao desliga webhook ja inativo (preserva auto_disabled_at)", () => {
  const decision = decideBreaker({ active: false, consecutiveFailures: 9, isReplay: false });
  assertEquals(decision.autoDisable, false);
});

Deno.test("replay nao desliga o webhook", () => {
  const decision = decideBreaker({ active: true, consecutiveFailures: 9, isReplay: true });
  assertEquals(decision.autoDisable, false);
  assertEquals(decision.consecutiveFailures, 10);
});

Deno.test("consecutive_failures nulo comeca em 1", () => {
  assertEquals(decideBreaker({ active: true, consecutiveFailures: null, isReplay: false }).consecutiveFailures, 1);
});

Deno.test("corpo de producao nao leva a marca de teste", () => {
  const body = JSON.parse(buildDeliveryBody({
    event: "order.created",
    payload: { id: 1 },
    timestamp: "2026-12-03T00:00:00.000Z",
  }));
  assertEquals(body.event, "order.created");
  assertEquals(body.data, { id: 1 });
  assertEquals(body.test, undefined);
});

Deno.test("corpo de teste tem a marca e payload nulo vira null", () => {
  const body = JSON.parse(buildDeliveryBody({
    event: "order.created",
    payload: undefined,
    timestamp: "2026-12-03T00:00:00.000Z",
    testMode: true,
  }));
  assertEquals(body.test, true);
  assertEquals(body.data, null);
});

Deno.test("headers de producao levam tentativa e assinatura", () => {
  const headers = buildDeliveryHeaders({
    event: "order.created",
    webhookId: "w-1",
    attempt: 2,
    signature: "abc",
  });
  assertEquals(headers["X-Delivery-Attempt"], "2");
  assertEquals(headers["X-Signature-256"], "sha256=abc");
  assertEquals(headers["X-Test-Mode"], undefined);
  assertEquals(headers["User-Agent"], "PromoGifts-Webhooks/1.0");
});

Deno.test("headers de teste marcam X-Test-Mode e omitem assinatura ausente", () => {
  const headers = buildDeliveryHeaders({
    event: "order.created",
    webhookId: "w-1",
    testMode: true,
  });
  assertEquals(headers["X-Test-Mode"], "1");
  assertEquals(headers["X-Signature-256"], undefined);
  assertEquals(headers["X-Delivery-Attempt"], undefined);
  assertEquals(headers["User-Agent"], "PromoGifts-Webhooks/1.0 (test)");
});