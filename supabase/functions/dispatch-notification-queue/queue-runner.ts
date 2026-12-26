/**
 * ADM-27: `scheduled_notifications` (Não Perturbe) e `notification_digests`
 * (resumo) acumulavam linhas e nenhum job as despachava.
 */
import {
  canaisHabilitados,
  dentroDoDnd,
  type NotificationPreferences,
} from "./notification-channels.ts";
import { enviarEmailNotificacoes, type EmailNotificacao } from "./notification-email.ts";
import { enviarWhatsappNotificacoes } from "./notification-whatsapp.ts";
import { enviarSmsNotificacoes } from "./notification-sms.ts";

const BATCH_LIMIT = 25;

export interface RunnerDeps {
  buscarVencidas: (limite: number) => Promise<Agendada[]>;
  buscarDigests: (limite: number) => Promise<Digest[]>;
  buscarPreferencias: (userId: string) => Promise<NotificationPreferences | null>;
  buscarEmail: (userId: string) => Promise<string | undefined>;
  /** Telefone do colaborador (`profiles.phone`), destino do WhatsApp. */
  buscarWhatsapp: (userId: string) => Promise<string | undefined>;
  /**
   * Telefone do colaborador para SMS, em ordem de preferencia: o que ele mesmo
   * cadastrou em `notification_preferences.phone_number`, senao `profiles.phone`.
   * Ausente = SMS nao configurado nesta instalacao.
   */
  buscarTelefoneSms?: (userId: string) => Promise<string | undefined>;
  inserirNoApp: (userId: string, notificacao: EmailNotificacao) => Promise<void>;
  marcarAgendada: (id: string, status: "sent" | "failed", erro?: string) => Promise<void>;
  marcarDigest: (id: string, status: "sent" | "failed", erro?: string) => Promise<void>;
  logar: (entrada: Record<string, unknown>) => Promise<void>;
  /**
   * PLA-T047: o destinatário ainda está vigente? `profiles.is_active` sem
   * `deleted_at`. Ausente = não filtra (compatibilidade com chamadas antigas).
   * Sem esta guarda, um colaborador desligado continuava recebendo o aviso da
   * cooperativa por e-mail, WhatsApp e SMS.
   */
  destinatarioAtivo?: (userId: string) => Promise<boolean>;
  /** Kill switch global (`notification_channels`). Ausente = canal ativo. */
  canalAtivo?: (canal: "email" | "whatsapp" | "sms") => Promise<boolean>;
  resendKey: string | undefined;
  /** Porta unica de recado de maquina no WhatsApp (Zapp Web V2). */
  zappUrl?: string;
  /** EDG-23: credencial Twilio (segredo da edge, nunca no banco). */
  twilioAccountSid?: string;
  twilioAuthToken?: string;
  twilioFrom?: string;
  zappSecret?: string;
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

/** Resultado por canal de uma entrega — cada um vira uma linha em `notification_logs`. */
export interface EntregaCanal {
  channel: "email" | "whatsapp" | "sms";
  status: "success" | "skipped" | "error";
  motivo?: string;
}

async function entregar(
  deps: RunnerDeps,
  userId: string,
  notificacoes: EmailNotificacao[],
  assunto: string,
  idempotencyKey: string,
): Promise<{ status: "success" | "skipped" | "error"; motivo?: string; canais: EntregaCanal[] }> {
  const prefs = await deps.buscarPreferencias(userId);
  const canais = canaisHabilitados(prefs);

  // PLA-T047: desligado não recebe aviso. A checagem vem antes do sino e de
  // qualquer canal externo — inclusive do WhatsApp, que é o mais intrusivo.
  if (deps.destinatarioAtivo && !(await deps.destinatarioAtivo(userId))) {
    return {
      status: "skipped",
      motivo: "destinatario_inativo",
      canais: [],
    };
  }

  for (const n of notificacoes) {
    await deps.inserirNoApp(userId, n);
  }

  const entregas: EntregaCanal[] = [];

  // O sino acima segue entregue; só o e-mail respeita o canal desligado pelo admin.
  if (canais.includes("email")) {
    if (deps.canalAtivo && !(await deps.canalAtivo("email"))) {
      entregas.push({ channel: "email", status: "skipped", motivo: "canal_desativado" });
    } else {
      const email = await deps.buscarEmail(userId);
      entregas.push({
        channel: "email",
        ...await enviarEmailNotificacoes(deps.resendKey, email, assunto, notificacoes, idempotencyKey, deps.fetcher),
      });
    }
  } else {
    entregas.push({ channel: "email", status: "skipped", motivo: "email desabilitado" });
  }

  // WhatsApp é o canal intrusivo: respeita o Não Perturbe mesmo quando a fila
  // entrega fora da janela (resumo das 08:00 pode ser consumido às 07:00).
  if (canais.includes("whatsapp")) {
    if (dentroDoDnd(prefs, deps.agora)) {
      entregas.push({ channel: "whatsapp", status: "skipped", motivo: "nao_perturbe" });
    } else if (deps.canalAtivo && !(await deps.canalAtivo("whatsapp"))) {
      entregas.push({ channel: "whatsapp", status: "skipped", motivo: "canal_desativado" });
    } else {
      const telefone = await deps.buscarWhatsapp(userId);
      const email = await deps.buscarEmail(userId);
      entregas.push({
        channel: "whatsapp",
        ...await enviarWhatsappNotificacoes(
          { url: deps.zappUrl, secret: deps.zappSecret },
          { telefone, email },
          notificacoes,
          `whatsapp:${idempotencyKey}`,
          deps.fetcher,
        ),
      });
    }
  }

  // EDG-23: SMS e o canal mais caro e o menos usado; so sai quando o
  // colaborador liga E a instalacao tem Twilio configurado. Respeita o Nao
  // Perturbe como o WhatsApp.
  if (canais.includes("sms")) {
    if (dentroDoDnd(prefs, deps.agora)) {
      entregas.push({ channel: "sms", status: "skipped", motivo: "nao_perturbe" });
    } else if (deps.canalAtivo && !(await deps.canalAtivo("sms"))) {
      entregas.push({ channel: "sms", status: "skipped", motivo: "canal_desativado" });
    } else {
      const telefone = deps.buscarTelefoneSms ? await deps.buscarTelefoneSms(userId) : undefined;
      entregas.push({
        channel: "sms",
        ...await enviarSmsNotificacoes(
          { accountSid: deps.twilioAccountSid, authToken: deps.twilioAuthToken, from: deps.twilioFrom },
          { telefone },
          notificacoes,
          `sms:${idempotencyKey}`,
          deps.fetcher,
        ),
      });
    }
  }

  const falhas = entregas.filter((e) => e.status === "error");
  const sucessos = entregas.filter((e) => e.status === "success");
  const motivo = entregas
    .filter((e) => e.status !== "success" && e.motivo)
    .map((e) => `${e.channel}: ${e.motivo}`)
    .join("; ");

  if (falhas.length > 0 && sucessos.length === 0) {
    return { status: "error", motivo, canais: entregas };
  }
  if (sucessos.length > 0) return { status: "success", motivo, canais: entregas };
  return { status: "skipped", motivo, canais: entregas };
}

export async function processarFila(deps: RunnerDeps): Promise<RunnerResultado> {
  const resultado: RunnerResultado = { agendadasEnviadas: 0, digestsEnviados: 0, falhas: 0 };

  for (const agendada of await deps.buscarVencidas(BATCH_LIMIT)) {
    const assunto = agendada.payload?.title ?? "Notificação";
    try {
      const entrega = await entregar(deps, agendada.user_id, [agendada.payload], assunto, `scheduled:${agendada.id}`);
      await deps.marcarAgendada(agendada.id, entrega.status === "error" ? "failed" : "sent", entrega.motivo);
      for (const canal of entrega.canais) {
        await deps.logar({
          user_id: agendada.user_id,
          channel: canal.channel,
          status: canal.status,
          contexto: "scheduled",
          motivo: canal.motivo,
        });
      }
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
      for (const canal of entrega.canais) {
        await deps.logar({
          user_id: digest.user_id,
          channel: canal.channel,
          status: canal.status,
          contexto: "digest",
          motivo: canal.motivo,
        });
      }
      if (entrega.status === "error") resultado.falhas++;
      else resultado.digestsEnviados++;
    } catch (erro) {
      await deps.marcarDigest(digest.id, "failed", String(erro));
      resultado.falhas++;
    }
  }

  return resultado;
}
