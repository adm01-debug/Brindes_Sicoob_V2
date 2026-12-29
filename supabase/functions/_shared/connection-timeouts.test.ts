import { assertEquals, assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  DEFAULT_TIMEOUTS_MS,
  MAX_TIMEOUT_MS,
  MIN_TIMEOUT_MS,
  resolveTimeout,
} from "./connection-timeouts.ts";

// Latência real medida em produção sobre 394 testes de `connection_test_history`
// (todos bem-sucedidos): p50 3039ms, p90 5169ms, p99 5940ms, máximo 6004ms.
const LATENCIA_P99_MEDIDA_MS = 5940;

Deno.test("timeout de supabase tem margem sobre o p99 real", () => {
  // O defeito era este: o teto de 6000ms ficava 60ms acima do p99, então o
  // teste periódico falhava por lentidão normal e abria incidente de
  // "conexão com erro" para os admins.
  const margem = DEFAULT_TIMEOUTS_MS.supabase - LATENCIA_P99_MEDIDA_MS;
  assert(
    margem >= 3000,
    `margem de ${margem}ms sobre o p99 é insuficiente para absorver oscilação`,
  );
});

Deno.test("nenhum tipo de conexão tem teto abaixo do p99 medido", () => {
  for (const [tipo, ms] of Object.entries(DEFAULT_TIMEOUTS_MS)) {
    assert(ms > LATENCIA_P99_MEDIDA_MS, `${tipo}: ${ms}ms não cobre o p99 medido`);
  }
});

Deno.test("override continua preso ao intervalo permitido", () => {
  assertEquals(resolveTimeout("supabase", 999999), MAX_TIMEOUT_MS);
  assertEquals(resolveTimeout("supabase", 5), MIN_TIMEOUT_MS);
});

Deno.test("sem override usa o default do tipo", () => {
  assertEquals(resolveTimeout("supabase"), DEFAULT_TIMEOUTS_MS.supabase);
  assertEquals(resolveTimeout("n8n", null), DEFAULT_TIMEOUTS_MS.n8n);
});

Deno.test("override válido é respeitado sem clamp", () => {
  assertEquals(resolveTimeout("supabase", 4500), 4500);
});
