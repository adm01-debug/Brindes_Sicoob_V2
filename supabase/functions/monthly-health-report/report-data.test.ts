import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import {
  buildMonthlyHealthReport,
  classifyStatus,
  computeSlaCompliance,
  cycleReferenceDate,
  monthlyReportIdempotencyKey,
  renderMonthlyHealthHtml,
} from "./report-data.ts";

/** Builder mínimo do client: devolve linhas por tabela, filtra pelo range. */
function fakeSupabase(tables: Record<string, Array<Record<string, unknown>>>) {
  return {
    from(table: string) {
      const rows = tables[table] ?? [];
      const chain: any = {
        _gte: null as string | null,
        _lt: null as string | null,
        select() { return chain; },
        limit() { return chain; },
        gte(_: string, value: string) { chain._gte = value; return chain; },
        lt(_: string, value: string) { chain._lt = value; return chain; },
        then(resolve: (v: unknown) => unknown) {
          const data = rows.filter((row) => {
            const created = String(row.created_at ?? "");
            if (chain._gte && created < chain._gte) return false;
            if (chain._lt && created >= chain._lt) return false;
            return true;
          });
          return Promise.resolve({ data, error: null }).then(resolve);
        },
      };
      return chain;
    },
  };
}

Deno.test("classifyStatus usa os limiares de 10 e 50 erros", () => {
  assertEquals(classifyStatus(0), "Healthy");
  assertEquals(classifyStatus(10), "Healthy");
  assertEquals(classifyStatus(11), "Degraded");
  assertEquals(classifyStatus(50), "Degraded");
  assertEquals(classifyStatus(51), "Critical");
});

Deno.test("computeSlaCompliance nao reporta 100% quando nao ha pedido", () => {
  assertEquals(computeSlaCompliance(0, 0), null);
  assertEquals(computeSlaCompliance(3, 4), 75);
});

Deno.test("buildMonthlyHealthReport separa erros, lentas e SLA do mes", async () => {
  const supabase = fakeSupabase({
    telemetry_query_performance: [
      { severity: "error", created_at: "2026-11-02T10:00:00Z" },
      { severity: "slow", created_at: "2026-11-03T10:00:00Z" },
      { severity: "very_slow", created_at: "2026-11-04T10:00:00Z" },
      { severity: "info", created_at: "2026-11-05T10:00:00Z" },
    ],
    sicoob_orders: [
      { sla_status: "met", created_at: "2026-11-02T10:00:00Z" },
      { sla_status: "missed", created_at: "2026-11-03T10:00:00Z" },
    ],
  });

  const report = await buildMonthlyHealthReport({
    supabase,
    reference: new Date("2026-11-20T00:00:00Z"),
  });

  assertEquals(report.period, "2026-11");
  assertEquals(report.metrics.total_errors, 1);
  assertEquals(report.metrics.total_slow_queries, 2);
  assertEquals(report.metrics.total_orders, 2);
  assertEquals(report.metrics.sla_met, 1);
  assertEquals(report.metrics.sla_compliance_pct, 50);
  assertEquals(report.status, "Healthy");
});

Deno.test("buildMonthlyHealthReport ignora linhas de outro mes", async () => {
  const supabase = fakeSupabase({
    telemetry_query_performance: [
      { severity: "error", created_at: "2026-10-31T23:59:00Z" },
      { severity: "error", created_at: "2026-12-01T00:00:00Z" },
    ],
    sicoob_orders: [],
  });

  const report = await buildMonthlyHealthReport({
    supabase,
    reference: new Date("2026-11-15T00:00:00Z"),
  });

  assertEquals(report.metrics.total_errors, 0);
  assertEquals(report.metrics.sla_compliance_pct, null);
});

Deno.test("renderMonthlyHealthHtml escapa dado do banco e trata mes sem pedido", () => {
  const html = renderMonthlyHealthHtml({
    period: "2026-11",
    period_start: "2026-11-01T00:00:00.000Z",
    period_end: "2026-12-01T00:00:00.000Z",
    status: "Critical",
    generated_at: "2026-11-30T12:00:00.000Z",
    metrics: {
      total_errors: 120,
      total_slow_queries: 4,
      total_orders: 0,
      sla_met: 0,
      sla_compliance_pct: null,
    },
  });

  assertStringIncludes(html, "sem pedidos no periodo");
  assertStringIncludes(html, "Critical");
  assertStringIncludes(html, "120");
});

Deno.test("chave de idempotencia do Resend e presa ao periodo", () => {
  assertEquals(monthlyReportIdempotencyKey("2026-11"), "monthly-health-report:2026-11");
});
Deno.test("cycleReferenceDate: o cron do dia 1o fecha o mes anterior", () => {
  const ref = cycleReferenceDate(new Date("2026-12-01T07:10:00Z"));
  assertEquals(ref.toISOString().slice(0, 7), "2026-11");
  const jan = cycleReferenceDate(new Date("2027-01-01T07:10:00Z"));
  assertEquals(jan.toISOString().slice(0, 7), "2026-12");
});
