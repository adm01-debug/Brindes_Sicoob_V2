import { assertEquals } from "jsr:@std/assert@1";
import { classificarErro, registrarMetricaDeEntrega } from "./delivery-metrics.ts";

/** Cliente falso que captura a linha inserida. */
function clienteFalso(resultado: { error?: { message: string } | null } = {}) {
  const inserts: Array<{ tabela: string; valores: Record<string, unknown> }> = [];
  return {
    inserts,
    client: {
      from(tabela: string) {
        return {
          insert(valores: Record<string, unknown>) {
            inserts.push({ tabela, valores });
            return Promise.resolve(resultado);
          },
        };
      },
    },
  };
}

const base = {
  request_id: "req-1",
  source: "outbound_webhook",
  event_type: "order.created",
  endpoint: "https://exemplo.test/hook",
  http_status: 200,
  duration_ms: 42,
  attempt: 1,
  success: true,
};

Deno.test("grava a metrica em webhook_delivery_metrics com direction outbound", async () => {
  const { client, inserts } = clienteFalso();
  await registrarMetricaDeEntrega(client, base);
  assertEquals(inserts.length, 1);
  assertEquals(inserts[0].tabela, "webhook_delivery_metrics");
  assertEquals(inserts[0].valores.direction, "outbound");
  assertEquals(inserts[0].valores.request_id, "req-1");
  assertEquals(inserts[0].valores.http_status, 200);
});

Deno.test("trunca error_message em 1000 caracteres", async () => {
  const { client, inserts } = clienteFalso();
  await registrarMetricaDeEntrega(client, {
    ...base, success: false, error_message: "x".repeat(5000),
  });
  assertEquals((inserts[0].valores.error_message as string).length, 1000);
});

Deno.test("telemetria nunca lanca: erro de insert e engolido", async () => {
  const { client } = clienteFalso({ error: { message: "boom" } });
  await registrarMetricaDeEntrega(client, base);
});

Deno.test("telemetria nunca lanca: cliente que explode e engolido", async () => {
  const client = { from() { throw new Error("rede caiu"); } };
  await registrarMetricaDeEntrega(client as never, base);
});

Deno.test("classificarErro separa timeout, auth, rate limit e rede", () => {
  assertEquals(classificarErro(null), null);
  assertEquals(classificarErro(new Error("request timed out")), "TimeoutError");
  assertEquals(classificarErro(new Error("HTTP 403")), "AuthError");
  assertEquals(classificarErro(new Error("429 rate limit")), "RateLimitError");
  assertEquals(classificarErro(new Error("fetch failed")), "NetworkError");
});
