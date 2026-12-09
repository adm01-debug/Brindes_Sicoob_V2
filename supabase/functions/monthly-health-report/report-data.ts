/**
 * DOC-34: o relatorio mensal de saude era calculado e devolvido no corpo da
 * resposta HTTP. `net.http_post` descarta o corpo, entao nenhum cron conseguia
 * entrega-lo a gestao e o que existia era uma tela de consulta manual.
 *
 * Este modulo separa o calculo do efeito: monta o relatorio, monta o HTML,
 * grava em `monthly_health_reports` e dispara o e-mail. Um ciclo por mes, com
 * chave de idempotencia presa ao periodo — duas invocacoes do cron no mesmo
 * mes nao geram dois e-mails.
 */

export type HealthStatus = "Healthy" | "Degraded" | "Critical";

/** Teto de linhas lidas por metrica: cobre o periodo inteiro sem varrer tudo. */
export const SCAN_LIMIT = 50000;

/**
 * Limiares de erro no mes. Ficam aqui, exportados, para o teste e a tela
 * mostrarem o mesmo numero que a decisao usa.
 */
export function classifyStatus(totalErrors: number): HealthStatus {
  if (totalErrors > 50) return "Critical";
  if (totalErrors > 10) return "Degraded";
  return "Healthy";
}

/**
 * Conformidade de SLA em pontos percentuais.
 *
 * Antes devolvia 100% quando nao havia pedido nenhum: um mes sem operacao
 * aparecia como excelencia. Sem pedidos a conformidade e nula, nao perfeita.
 */
export function computeSlaCompliance(met: number, total: number): number | null {
  if (!Number.isFinite(total) || total <= 0) return null;
  return (met / total) * 100;
}

export interface MonthlyHealthMetrics {
  total_errors: number;
  total_slow_queries: number;
  total_orders: number;
  sla_met: number;
  sla_compliance_pct: number | null;
}

export interface MonthlyHealthReport {
  period: string;
  period_start: string;
  period_end: string;
  status: HealthStatus;
  metrics: MonthlyHealthMetrics;
  generated_at: string;
}

type SupabaseLike = {
  from: (table: string) => any;
};

export interface BuildInput {
  supabase: SupabaseLike;
  reference?: Date;
  /** Instante real da geracao; padrao = `reference` (testes). */
  generatedAt?: Date;
  scanLimit?: number;
}

function monthWindow(reference: Date): { period: string; start: Date; end: Date } {
  const start = new Date(Date.UTC(reference.getUTCFullYear(), reference.getUTCMonth(), 1));
  const end = new Date(Date.UTC(reference.getUTCFullYear(), reference.getUTCMonth() + 1, 1));
  const period = start.toISOString().slice(0, 7);
  return { period, start, end };
}

async function countBySeverity(
  supabase: SupabaseLike,
  start: Date,
  end: Date,
  limit: number,
): Promise<{ errors: number; slow: number }> {
  const { data, error } = await supabase
    .from("telemetry_query_performance")
    .select("severity")
    .gte("created_at", start.toISOString())
    .lt("created_at", end.toISOString())
    .limit(limit);
  if (error) throw error;
  const rows: Array<{ severity?: string | null }> = Array.isArray(data) ? data : [];
  const errors = rows.filter((r) => r.severity === "error").length;
  const slow = rows.filter((r) => r.severity === "slow" || r.severity === "very_slow").length;
  return { errors, slow };
}

async function slaTotals(
  supabase: SupabaseLike,
  start: Date,
  end: Date,
  limit: number,
): Promise<{ total: number; met: number }> {
  const { data, error } = await supabase
    .from("sicoob_orders")
    .select("sla_status")
    .gte("created_at", start.toISOString())
    .lt("created_at", end.toISOString())
    .limit(limit);
  if (error) throw error;
  const rows: Array<{ sla_status?: string | null }> = Array.isArray(data) ? data : [];
  return { total: rows.length, met: rows.filter((r) => r.sla_status === "met").length };
}

/**
 * Data de referencia do ciclo disparado pelo cron.
 *
 * O cron roda no dia 1o as 07:10 UTC (`10 7 1 * *`): nesse instante o "mes
 * corrente" acabou de comecar e esta vazio. O relatorio do ciclo e o do mes que
 * terminou, entao a referencia e o ultimo dia do mes anterior. A consulta manual
 * continua olhando o mes corrente (acumulado ate agora).
 */
export function cycleReferenceDate(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0, 12));
}

/** Monta o relatorio do mes de `reference` (mes corrente por padrao). */
export async function buildMonthlyHealthReport(input: BuildInput): Promise<MonthlyHealthReport> {
  const reference = input.reference ?? new Date();
  const limit = input.scanLimit ?? SCAN_LIMIT;
  const { period, start, end } = monthWindow(reference);

  const [telemetry, sla] = await Promise.all([
    countBySeverity(input.supabase, start, end, limit),
    slaTotals(input.supabase, start, end, limit),
  ]);

  return {
    period,
    period_start: start.toISOString(),
    period_end: end.toISOString(),
    status: classifyStatus(telemetry.errors),
    generated_at: (input.generatedAt ?? reference).toISOString(),
    metrics: {
      total_errors: telemetry.errors,
      total_slow_queries: telemetry.slow,
      total_orders: sla.total,
      sla_met: sla.met,
      sla_compliance_pct: computeSlaCompliance(sla.met, sla.total),
    },
  };
}

function escapeHtml(value: unknown): string {
  return String(value ?? "\u2014").replace(/[&<>"']/g, (char) => {
    switch (char) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case "\"":
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}

/** HTML do e-mail enviado a gestao. Valores do banco sempre escapados. */
export function renderMonthlyHealthHtml(report: MonthlyHealthReport): string {
  const sla = report.metrics.sla_compliance_pct === null
    ? "sem pedidos no periodo"
    : `${report.metrics.sla_compliance_pct.toFixed(1)}%`;
  const inicio = new Date(report.period_start).toLocaleDateString("pt-BR", { timeZone: "UTC" });
  const fim = new Date(report.period_end).toLocaleDateString("pt-BR", { timeZone: "UTC" });
  return `<h2>Relatorio mensal de saude \u2014 ${escapeHtml(report.period)}</h2>`
    + `<p>Periodo de ${escapeHtml(inicio)} a ${escapeHtml(fim)}.</p>`
    + `<p><strong>Situacao:</strong> ${escapeHtml(report.status)}</p>`
    + "<ul>"
    + `<li>Erros registrados: ${escapeHtml(report.metrics.total_errors)}</li>`
    + `<li>Consultas lentas: ${escapeHtml(report.metrics.total_slow_queries)}</li>`
    + `<li>Pedidos Sicoob: ${escapeHtml(report.metrics.total_orders)}</li>`
    + `<li>Conformidade de SLA: ${escapeHtml(sla)}</li>`
    + "</ul>"
    + "<p>Gerado automaticamente pelo Promo Gifts / Brindes Sicoob.</p>";
}

export interface PersistInput {
  supabase: SupabaseLike;
  report: MonthlyHealthReport;
  recipients: string[];
}

/**
 * Grava o ciclo. `period` e unico na tabela: a segunda invocacao do mesmo mes
 * nao cria linha nova, entao o e-mail tambem nao sai duas vezes.
 *
 * Devolve `created = false` quando o ciclo ja existia, e o chamador trata isso
 * como sucesso silencioso (nada a enviar).
 */
export async function persistMonthlyHealthReport(input: PersistInput): Promise<{
  created: boolean;
  id: string | null;
}> {
  const { data, error } = await input.supabase
    .from("monthly_health_reports")
    .insert({
      period: input.report.period,
      status: input.report.status,
      metrics: input.report.metrics,
      recipients: input.recipients,
      generated_at: input.report.generated_at,
    })
    .select("id")
    .maybeSingle();

  if (error) {
    // 23505 = unique_violation: o ciclo do mes ja foi gravado.
    if ((error as { code?: string }).code === "23505") return { created: false, id: null };
    throw error;
  }
  const id = data && typeof (data as { id?: unknown }).id === "string"
    ? (data as { id: string }).id
    : null;
  return { created: true, id };
}

/** Marca o ciclo como enviado. Idempotente por `period`. */
export async function markMonthlyReportSent(
  supabase: SupabaseLike,
  period: string,
  providerId: string,
): Promise<void> {
  const { error } = await supabase
    .from("monthly_health_reports")
    .update({ sent_at: new Date().toISOString(), provider_message_id: providerId })
    .eq("period", period);
  if (error) throw error;
}

/** Chave de idempotencia do Resend para o ciclo. */
export function monthlyReportIdempotencyKey(period: string): string {
  return `monthly-health-report:${period}`;
}