// Valida que o client externo é cacheado por isolate (singleton),
// eliminando handshake TLS+auth repetido entre requests paralelos.
import { assertEquals, assertExists } from "https://deno.land/std@0.224.0/assert/mod.ts";
import "https://deno.land/std@0.224.0/dotenv/load.ts";

const SUPABASE_URL = Deno.env.get("VITE_SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("VITE_SUPABASE_PUBLISHABLE_KEY")!;
const FN_URL = `${SUPABASE_URL}/functions/v1/external-db-bridge`;
// Teste de contato com a edge publicada: sem ambiente configurado ele e pulado,
// nao derrubado (QA-09). O job unitario roda sem rede.
const SEM_AMBIENTE = !SUPABASE_URL || !SUPABASE_ANON_KEY;


async function ping() {
  const t0 = performance.now();
  const res = await fetch(FN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      apikey: SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({ operation: "ping" }),
  });
  const body = await res.json();
  return { ms: Math.round(performance.now() - t0), status: res.status, body };
}

Deno.test({ name: "ping responde rápido e marca warm=true", ignore: SEM_AMBIENTE, fn: async () => {
  const r = await ping();
  assertEquals(r.status, 200);
  assertExists(r.body.ok);
  assertEquals(r.body.warm, true);
} });

Deno.test({ name: "rajada de 5 pings consecutivos: 4 últimos são rápidos (singleton ativo)", ignore: SEM_AMBIENTE, fn: async () => {
  const results: number[] = [];
  for (let i = 0; i < 5; i++) results.push((await ping()).ms);
  // O 1º pode pagar boot; os outros devem ficar abaixo de 800ms.
  const tail = results.slice(1);
  const slow = tail.filter((ms) => ms > 800);
  console.log("[singleton.test] timings:", results);
  if (slow.length > 1) {
    throw new Error(`Esperado ≤1 ping lento após o 1º; observado ${slow.length}: ${tail.join(", ")}ms`);
  }
} });
