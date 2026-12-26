/**
 * ADM-27: preferências de notificação (canal, Não Perturbe, resumo) eram
 * gravadas na UI e nunca aplicadas — nada lia `notification_preferences`.
 * Este módulo concentra a decisão de canal usada pelo despachante.
 */
export type NotificationChannel = "app" | "email" | "whatsapp" | "sms";

export interface NotificationPreferences {
  email_enabled?: boolean | null;
  push_enabled?: boolean | null;
  whatsapp_enabled?: boolean | null;
  /** EDG-23: SMS (Twilio). Desligado por padrao — custa por mensagem. */
  sms_enabled?: boolean | null;
  dnd_enabled?: boolean | null;
  dnd_start?: string | null;
  dnd_end?: string | null;
  digest_enabled?: boolean | null;
  digest_frequency?: string | null;
}

export const DEFAULT_CHANNELS: NotificationChannel[] = ["app", "email"];

/** Canais habilitados pelo usuário. O app (sino) é sempre entregue. */
export function canaisHabilitados(prefs: NotificationPreferences | null): NotificationChannel[] {
  if (!prefs) return DEFAULT_CHANNELS;
  const canais: NotificationChannel[] = ["app"];
  if (prefs.email_enabled) canais.push("email");
  if (prefs.whatsapp_enabled) canais.push("whatsapp");
  // EDG-23: SMS so entra quando o colaborador liga; nunca e padrao (custa por mensagem).
  if (prefs.sms_enabled) canais.push("sms");
  return canais;
}

/** Fuso oficial das janelas de silencio e dos resumos. O runtime (Deno) roda em
 * UTC: sem converter, um "Nao Perturbe" de 22:00-08:00 so comecava as 19:00 de
 * Brasilia e o resumo "das 08:00" chegava as 05:00. */
const FUSO_HORARIO = "America/Sao_Paulo";

interface DataLocal {
  horas: number;
  minutos: number;
}

function partesLocais(instante: Date): DataLocal {
  const partes = new Intl.DateTimeFormat("en-GB", {
    timeZone: FUSO_HORARIO,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instante);
  const valor = (tipo: string) => Number(partes.find((p) => p.type === tipo)?.value ?? 0);
  return { horas: valor("hour"), minutos: valor("minute") };
}

/** Instante UTC correspondente a `horas:minutos` do fuso, no dia local do
 * instante de referencia, somado de `dias` dias locais. */
function instanteLocal(instante: Date, horas: number, minutos: number, dias = 0): Date {
  const { horas: hLocal, minutos: mLocal } = partesLocais(instante);
  const alvo = new Date(instante);
  // Ajusta pelo desvio entre a hora local e a do runtime, sem depender do
  // horario de verao: a diferenca de Brasilia e fixa em -03:00 desde 2019.
  const desvioMinutos = (horas - hLocal) * 60 + (minutos - mLocal) + dias * 24 * 60;
  alvo.setMinutes(alvo.getMinutes() + desvioMinutos);
  return alvo;
}

function minutos(hhmm: string | null | undefined, padrao: string): number {
  const [h, m] = (hhmm || padrao).split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

/**
 * `true` quando o horário atual está dentro da janela de Não Perturbe.
 * A janela pode atravessar a meia-noite (ex.: 22:00 → 08:00).
 */
export function dentroDoDnd(
  prefs: NotificationPreferences | null,
  agora: Date = new Date(),
): boolean {
  if (!prefs?.dnd_enabled) return false;
  const { horas, minutos: minutoLocal } = partesLocais(agora);
  const atual = horas * 60 + minutoLocal;
  const inicio = minutos(prefs.dnd_start, "22:00");
  const fim = minutos(prefs.dnd_end, "08:00");
  return inicio > fim ? atual >= inicio || atual <= fim : atual >= inicio && atual <= fim;
}

/** Data em que a janela de DND termina a partir de `agora`. */
export function fimDoDnd(prefs: NotificationPreferences | null, agora: Date = new Date()): Date {
  const fim = minutos(prefs?.dnd_end, "08:00");
  let resultado = instanteLocal(agora, Math.floor(fim / 60), fim % 60);
  if (resultado <= agora) resultado = instanteLocal(agora, Math.floor(fim / 60), fim % 60, 1);
  return resultado;
}

/** Próximo horário de resumo, conforme a frequência escolhida. */
export function proximoResumo(
  frequencia: string | null | undefined,
  agora: Date = new Date(),
): Date {
  if (frequencia === "weekly") {
    // Segunda-feira as 08:00 locais
    const diaLocal = new Date(
      new Intl.DateTimeFormat("en-CA", {
        timeZone: FUSO_HORARIO,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(agora) + "T12:00:00Z",
    ).getUTCDay();
    const diasAteSegunda = (8 - diaLocal) % 7 || 7;
    return instanteLocal(agora, 8, 0, diasAteSegunda);
  }
  let alvo = instanteLocal(agora, 8, 0);
  if (alvo <= agora) alvo = instanteLocal(agora, 8, 0, 1);
  return alvo;
}

/** Decide o destino de uma notificação: imediata, agendada (DND) ou resumo. */
export type Roteamento =
  | { tipo: "imediato" }
  | { tipo: "agendado"; quando: Date }
  | { tipo: "resumo"; quando: Date };

export function rotearNotificacao(
  prefs: NotificationPreferences | null,
  agora: Date = new Date(),
): Roteamento {
  if (dentroDoDnd(prefs, agora)) return { tipo: "agendado", quando: fimDoDnd(prefs, agora) };
  if (prefs?.digest_enabled) return { tipo: "resumo", quando: proximoResumo(prefs.digest_frequency, agora) };
  return { tipo: "imediato" };
}
