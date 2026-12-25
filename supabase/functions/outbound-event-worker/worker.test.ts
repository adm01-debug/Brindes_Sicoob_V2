import { assertEquals } from "https://deno.land/std@0.224.0/assert/assert_equals.ts";
import {
  classificarExcecao,
  classificarResposta,
  montarCorpo,
  resumirLote,
  type EventoDaFila,
} from "./worker.ts";

const evento: EventoDaFila = {
  id: "11111111-1111-1111-1111-111111111111",
  event: "sicoob_order.created",
  payload: { id: "x", total_amount: 10 },
  attempts: 2,
  max_attempts: 5,
};

Deno.test("2xx conta como entregue", () => {
  assertEquals(classificarResposta(202, ""), { ok: true, status: 202 });
});

Deno.test("4xx e definitivo", () => {
  const r = classificarResposta(422, "payload invalido");
  assertEquals(r.ok, false);
  assertEquals(r.ok === false && r.definitive, true);
});

Deno.test("5xx e transitorio", () => {
  const r = classificarResposta(503, "");
  assertEquals(r.ok === false && r.definitive, false);
});

Deno.test("corpo de erro e truncado em 500 caracteres", () => {
  const r = classificarResposta(500, "x".repeat(900));
  assertEquals(r.ok === false && r.error.length <= 600, true);
});

Deno.test("excecao de rede nao e definitiva", () => {
  const r = classificarExcecao(new Error("ECONNRESET"));
  assertEquals(r.status, 0);
  assertEquals(r.ok === false && r.definitive, false);
  assertEquals(r.ok === false && r.error, "ECONNRESET");
});

Deno.test("corpo carrega procedencia da fila", () => {
  const corpo = JSON.parse(montarCorpo(evento));
  assertEquals(corpo.event, "sicoob_order.created");
  assertEquals(corpo.origin.fila, "outbound_event_queue");
  assertEquals(corpo.origin.tentativa, 2);
});

Deno.test("payload nulo vira objeto vazio", () => {
  const corpo = JSON.parse(montarCorpo({ ...evento, payload: null }));
  assertEquals(corpo.payload, {});
});

Deno.test("resumo separa entregue, adiado e definitivo", () => {
  const resumo = resumirLote([
    { ok: true, status: 200 },
    { ok: false, status: 500, definitive: false, error: "e" },
    { ok: false, status: 400, definitive: true, error: "e" },
  ]);
  assertEquals(resumo, { total: 3, entregues: 1, adiados: 1, definitivos: 1 });
});
