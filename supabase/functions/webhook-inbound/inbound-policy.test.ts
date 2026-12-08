import { assertEquals } from "jsr:@std/assert@1";
import {
  decideInbound,
  isValidSlug,
  normalizeSignature,
  parsePayloadSafely,
  timingSafeEqual,
} from "./inbound-policy.ts";

const HEX = "a".repeat(64);

Deno.test("slug aceita formato do portal e recusa injeção", () => {
  assertEquals(isValidSlug("sicoob-pedidos"), true);
  assertEquals(isValidSlug("a1_b-2"), true);
  assertEquals(isValidSlug(""), false);
  assertEquals(isValidSlug("-comeca-com-hifen"), false);
  assertEquals(isValidSlug("tem espaço"), false);
  assertEquals(isValidSlug("a".repeat(101)), false);
  assertEquals(isValidSlug("../etc/passwd"), false);
});

Deno.test("normalizeSignature aceita header com e sem prefixo", () => {
  assertEquals(normalizeSignature(HEX), `sha256=${HEX}`);
  assertEquals(normalizeSignature(`sha256=${HEX}`), `sha256=${HEX}`);
  assertEquals(normalizeSignature("  "), "");
});

Deno.test("timingSafeEqual compara hex e recusa tamanho diferente", () => {
  assertEquals(timingSafeEqual(HEX, HEX), true);
  assertEquals(timingSafeEqual(HEX, "b".repeat(64)), false);
  assertEquals(timingSafeEqual(HEX, "a".repeat(63)), false);
});

Deno.test("assinatura correta em evento permitido e aceita", () => {
  const decision = decideInbound({
    endpoint: { hmac_secret_ref: "sicoob_webhook", allowed_events: ["order.created"] },
    secret: "segredo",
    signatureHeader: HEX,
    expectedHex: HEX,
    eventType: "order.created",
  });
  assertEquals(decision.accepted, true);
  assertEquals(decision.status, 200);
  assertEquals(decision.error, null);
});

Deno.test("assinatura errada devolve 401 e grava motivo", () => {
  const decision = decideInbound({
    endpoint: { hmac_secret_ref: "sicoob_webhook", allowed_events: [] },
    secret: "segredo",
    signatureHeader: "b".repeat(64),
    expectedHex: HEX,
    eventType: "order.created",
  });
  assertEquals(decision.accepted, false);
  assertEquals(decision.status, 401);
  assertEquals(decision.error, "HMAC inválido ou ausente");
});

Deno.test("endpoint com secret_ref e sem segredo resolve fail-closed", () => {
  const decision = decideInbound({
    endpoint: { hmac_secret_ref: "sicoob_webhook", allowed_events: [] },
    secret: null,
    signatureHeader: HEX,
    expectedHex: null,
    eventType: "order.created",
  });
  assertEquals(decision.accepted, false);
  assertEquals(decision.status, 401);
});

Deno.test("POST forjado sem header de assinatura nunca e aceito", () => {
  const decision = decideInbound({
    endpoint: { hmac_secret_ref: "sicoob_webhook", allowed_events: [] },
    secret: "segredo",
    signatureHeader: "",
    expectedHex: HEX,
    eventType: "order.created",
  });
  assertEquals(decision.accepted, false);
  assertEquals(decision.status, 401);
});

Deno.test("evento fora da allowlist devolve 422 mesmo com assinatura valida", () => {
  const decision = decideInbound({
    endpoint: { hmac_secret_ref: "sicoob_webhook", allowed_events: ["order.created"] },
    secret: "segredo",
    signatureHeader: HEX,
    expectedHex: HEX,
    eventType: "order.deleted",
  });
  assertEquals(decision.signatureValid, true);
  assertEquals(decision.eventAllowed, false);
  assertEquals(decision.accepted, false);
  assertEquals(decision.status, 422);
  assertEquals(decision.error, "Evento não permitido para este endpoint");
});

Deno.test("allowlist vazia aceita qualquer evento", () => {
  const decision = decideInbound({
    endpoint: { hmac_secret_ref: "sicoob_webhook", allowed_events: [] },
    secret: "segredo",
    signatureHeader: HEX,
    expectedHex: HEX,
    eventType: "qualquer.coisa",
  });
  assertEquals(decision.accepted, true);
});

Deno.test("endpoint sem secret_ref nao assina e nao aceita", () => {
  const decision = decideInbound({
    endpoint: { hmac_secret_ref: null, allowed_events: [] },
    secret: null,
    signatureHeader: HEX,
    expectedHex: HEX,
    eventType: "order.created",
  });
  assertEquals(decision.signatureValid, false);
  assertEquals(decision.accepted, false);
});

Deno.test("corpo invalido vira payload null em vez de derrubar o registro", () => {
  assertEquals(parsePayloadSafely("{ nao e json"), null);
  assertEquals(parsePayloadSafely("[1,2]"), [1, 2]);
  assertEquals(parsePayloadSafely("{\"a\":1}"), { a: 1 });
});