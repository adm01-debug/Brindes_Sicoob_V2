/**
 * "Enviar agora" de um relatorio agendado, isolado do Supabase para poder ser
 * testado sem banco. O chamador e um usuario logado (JWT), nao o cron: a posse
 * do agendamento precisa ser provada ANTES de qualquer acesso com service_role,
 * senao um vendedor dispararia (e leria, pelo e-mail) o relatorio de outro.
 */
import type { ScheduledReportBatchOutcome } from "../send-scheduled-reports/report-eligibility.ts";

/** Teto por agendamento: o envio manual nao pode virar spam na caixa do dono. */
export const MANUAL_SEND_BUDGET = { maxRequests: 3, windowSeconds: 300, blockSeconds: 300 };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ManualSendReport {
  id: string;
  user_id: string;
  email_to: string;
  is_active: boolean;
}

export interface ManualSendDependencies<T extends ManualSendReport> {
  /** Usuario autenticado (resolvido do JWT pelo authorize compartilhado). */
  userId: string;
  /** Leitura com o cliente DO USUARIO (RLS): so devolve linha propria. */
  loadOwnReport: (reportId: string) => Promise<T | null>;
  /** Teto de envios manuais por agendamento; devolve a resposta 429/503 ou null. */
  limitRate: (reportId: string) => Promise<Response | null>;
  /** Entrega com service_role. So e chamada depois da posse provada. */
  deliver: (report: T) => Promise<ScheduledReportBatchOutcome>;
}

/** Janela de 1 minuto: duplo clique reaproveita a chave e o Resend nao reenvia. */
export function buildManualIdempotencyScope(reportId: string, now: Date): string {
  return `scheduled-report-manual:${reportId}:${Math.floor(now.getTime() / 60_000)}`;
}

/**
 * O envio manual nao fecha o ciclo regular: `next_run_at` fica como esta, para
 * o clique nao fazer o proximo relatorio agendado ser pulado. `last_sent_at`
 * avanca, e a janela do proximo relatorio recomeca daqui, sem lacuna nem
 * sobreposicao de periodo.
 */
export function buildManualSentPatch(nowIso: string): { last_sent_at: string; updated_at: string } {
  return { last_sent_at: nowIso, updated_at: nowIso };
}

export function parseManualSendReportId(raw: unknown): string | null {
  if (!raw || typeof raw !== "object") return null;
  const value = (raw as { report_id?: unknown }).report_id;
  return typeof value === "string" && UUID.test(value) ? value : null;
}

function json(body: unknown, status: number, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export async function executeManualSend<T extends ManualSendReport>(
  rawBody: unknown,
  dependencies: ManualSendDependencies<T>,
  headers: Record<string, string>,
): Promise<Response> {
  const reportId = parseManualSendReportId(rawBody);
  if (!reportId) return json({ error: "report_id_invalido" }, 400, headers);

  // Agendamento alheio e inexistente respondem igual: nao revela que o id existe.
  const report = await dependencies.loadOwnReport(reportId);
  if (!report || report.user_id !== dependencies.userId) {
    return json({ error: "agendamento_nao_encontrado" }, 404, headers);
  }
  if (!report.is_active) return json({ error: "agendamento_pausado" }, 409, headers);

  const limited = await dependencies.limitRate(reportId);
  if (limited) return limited;

  const outcome = await dependencies.deliver(report);
  if (outcome.status === "sent" || outcome.status === "deactivated") {
    return json({ id: outcome.id, status: outcome.status, ...(outcome.error ? { error: outcome.error } : {}) }, 200, headers);
  }
  if (outcome.status === "blocked") {
    return json({ id: outcome.id, status: "blocked", error: outcome.error ?? "provedor_email_nao_configurado" }, 503, headers);
  }
  return json({ error: "erro_interno" }, 500, headers);
}
