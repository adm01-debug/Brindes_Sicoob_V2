/**
 * ADM-27: preferências de notificação (canal, Não Perturbe, resumo) eram
 * gravadas na UI e nunca aplicadas — nada lia `notification_preferences`.
 * Este módulo concentra a decisão de canal usada pelo despachante.
 */
export type NotificationChannel = "app" | "email" | "whatsapp";

export interface NotificationPreferences {
  email_enabled?: boolean | null;
  push_enabled?: boolean | null;
  whatsapp_enabled?: boolean | null;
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
  return canais;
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
  const atual = agora.getHours() * 60 + agora.getMinutes();
  const inicio = minutos(prefs.dnd_start, "22:00");
  const fim = minutos(prefs.dnd_end, "08:00");
  return inicio > fim ? atual >= inicio || atual <= fim : atual >= inicio && atual <= fim;
}

/** Data em que a janela de DND termina a partir de `agora`. */
export function fimDoDnd(prefs: NotificationPreferences | null, agora: Date = new Date()): Date {
  const fim = minutos(prefs?.dnd_end, "08:00");
  const resultado = new Date(agora);
  resultado.setHours(Math.floor(fim / 60), fim % 60, 0, 0);
  if (resultado <= agora) resultado.setDate(resultado.getDate() + 1);
  return resultado;
}

/** Próximo horário de resumo, conforme a frequência escolhida. */
export function proximoResumo(
  frequencia: string | null | undefined,
  agora: Date = new Date(),
): Date {
  const alvo = new Date(agora);
  alvo.setHours(8, 0, 0, 0);
  if (frequencia === "weekly") {
    // Segunda-feira às 08:00
    const diasAteSegunda = (8 - alvo.getDay()) % 7 || 7;
    alvo.setDate(alvo.getDate() + (alvo <= agora ? diasAteSegunda : diasAteSegunda - 7));
    return alvo;
  }
  if (alvo <= agora) alvo.setDate(alvo.getDate() + 1);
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
