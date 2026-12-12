import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { normalizeIdentifier, routeInboundEvent } from "./router.ts";

Deno.test("normalizeIdentifier reduz para o formato de evento", () => {
  assertEquals(normalizeIdentifier("  Bitrix24 API  "), "bitrix24_api");
  assertEquals(normalizeIdentifier("Pedido Criado"), "pedido_criado");
  assertEquals(normalizeIdentifier("pedido.criado--v2"), "pedido.criado_v2");
  assertEquals(normalizeIdentifier("__x__"), "x");
  assertEquals(normalizeIdentifier(null), "");
  assertEquals(normalizeIdentifier("   "), "");
});

Deno.test("encaminha evento aceito como inbound.<origem>.<evento>", () => {
  const decision = routeInboundEvent({
    sourceSystem: "n8n",
    eventType: "pedido.criado",
    payload: { id: 1 },
  });
  assertEquals(decision, { action: "forward", targetEvent: "inbound.n8n.pedido.criado" });
});

Deno.test("endpoint sem source_system nao encaminha e registra motivo", () => {
  const decision = routeInboundEvent({
    sourceSystem: null,
    eventType: "pedido.criado",
    payload: { id: 1 },
  });
  assertEquals(decision, { action: "skip", reason: "source_system_ausente" });
});

Deno.test("evento desconhecido ou vazio nao encaminha", () => {
  assertEquals(
    routeInboundEvent({ sourceSystem: "n8n", eventType: "unknown", payload: {} }),
    { action: "skip", reason: "event_type_desconhecido" },
  );
  assertEquals(
    routeInboundEvent({ sourceSystem: "n8n", eventType: "  ", payload: {} }),
    { action: "skip", reason: "event_type_desconhecido" },
  );
});

Deno.test("payload null (JSON invalido) nao e repassado ao destino", () => {
  assertEquals(
    routeInboundEvent({ sourceSystem: "n8n", eventType: "pedido.criado", payload: null }),
    { action: "skip", reason: "payload_invalido" },
  );
});

Deno.test("payload falso ou vazio continua sendo dado valido", () => {
  assertEquals(
    routeInboundEvent({ sourceSystem: "n8n", eventType: "ping", payload: {} }),
    { action: "forward", targetEvent: "inbound.n8n.ping" },
  );
  assertEquals(
    routeInboundEvent({ sourceSystem: "n8n", eventType: "ping", payload: false }),
    { action: "forward", targetEvent: "inbound.n8n.ping" },
  );
});