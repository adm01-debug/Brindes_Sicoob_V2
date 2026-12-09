/**
 * ADM-27: `scheduled_notifications` (Não Perturbe) e `notification_digests`
 * (resumo) acumulavam linhas e nenhum job as despachava.
 */
import {
  canaisHabilitados,
  type NotificationPreferences,
} from "./notification-channels.ts";
import { enviarEmailNotificacoes, type EmailNotificacao } from "./notification-email.ts";

const BATCH_LIMIT = 25;

export interface RunnerDeps {
  buscarVencidas: (limite: number) => Promise<Agendada[]>;
  buscarDigests: (limite: number) => Promise<Digest[]>;
  buscarPreferencias: (userId: string) => Promise<NotificationPreferences | null>;
  buscarEmail: (userId: string) => Promise<string | undefined>;
  inserirNoApp: (userId: string, notificacao: EmailNotificacao) => Promise<void>;
  marcarAgendada: (id: string, status: "sent" | "failed", erro?: string) => Promise<void>;
  marcarDigest: (id: string, status: "sent" | "failed", erro?: string) => Promise<void>;
  logar: (entrada: Record<string, unknown>) => Promise<void>;
  /** Kill switch global (`notification_channels`). Ausente = canal ativo. */
  canalAtivo?: (canal: "email") => Promise<boolean>;
  resendKey: string | undefined;
  fetcher?: typeof fetch;
  agora?: Date;
}

export interface Agendada {
  id: string;
  user_id: string;
  payload: EmailNotificacao & { category?: string };
}

export interface Digest {
  id: string;
  user_id: string;
  subject: string | null;
  content_data: EmailNotificacao[];
}

export interface RunnerResultado {
  agendadasEnviadas: number;
  digestsEnviados: number;
  falhas: number;
}

async function entregar(
  deps: RunnerDeps,
  userId: string,
  notificacoes: EmailNotificacao[],
  assunto: string,
  idempotencyKey: string,
): Promise<{ status: "success" | "skipped" | "error"; motivo?: string }> {
  const prefs = await deps.buscarPreferencias(userId);
  const canais = canaisHabilitados(prefs);

  for (const n of notificacoes) {
    await deps.inserirNoApp(userId, n);
  }

  if (!canais.includes("email")) return { status: "skipped", motivo: "email desabilitado" };
  // O sino acima segue entregue; só o e-mail respeita o canal desligado pelo admin.
  if (deps.canalAtivo && !(await deps.canalAtivo("email"))) return { status: "skipped", motivo: "canal_desativado" };
  const email = await deps.buscarEmail(userId);
  return enviarEmailNotificacoes(deps.resendKey, email, assunto, notificacoes, idempotencyKey, deps.fetcher);
}

export async function processarFila(deps: RunnerDeps): Promise<RunnerResultado> {
  const resultado: RunnerResultado = { agendadasEnviadas: 0, digestsEnviados: 0, falhas: 0 };

  for (const agendada of await deps.buscarVencidas(BATCH_LIMIT)) {
    const assunto = agendada.payload?.title ?? "Notificação";
    try {
      const entrega = await entregar(deps, agendada.user_id, [agendada.payload], assunto, `scheduled:${agendada.id}`);
      await deps.marcarAgendada(agendada.id, entrega.status === "error" ? "failed" : "sent", entrega.motivo);
      await deps.logar({ user_id: agendada.user_id, channel: "email", status: entrega.status, contexto: "scheduled", motivo: entrega.motivo });
      if (entrega.status === "error") resultado.falhas++;
      else resultado.agendadasEnviadas++;
    } catch (erro) {
      await deps.marcarAgendada(agendada.id, "failed", String(erro));
      resultado.falhas++;
    }
  }

  for (const digest of await deps.buscarDigests(BATCH_LIMIT)) {
    const notificacoes = digest.content_data ?? [];
    try {
      const entrega = await entregar(
        deps,
        digest.user_id,
        notificacoes,
        digest.subject ?? `Resumo de ${notificacoes.length} notificaçõe(s)`,
        `digest:${digest.id}`,
      );
      await deps.marcarDigest(digest.id, entrega.status === "error" ? "failed" : "sent", entrega.motivo);
      await deps.logar({ user_id: digest.user_id, channel: "email", status: entrega.status, contexto: "digest", motivo: entrega.motivo });
      if (entrega.status === "error") resultado.falhas++;
      else resultado.digestsEnviados++;
    } catch (erro) {
      await deps.marcarDigest(digest.id, "failed", String(erro));
      resultado.falhas++;
    }
  }

  return resultado;
}
