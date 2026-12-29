/**
 * EDG-23: canal SMS dos avisos.
 *
 * `notification_preferences.sms_enabled` e `notification_channels` (provider
 * `twilio`) existiam desde o inicio e nada os consumia: o despachante so tinha
 * e-mail e WhatsApp. Este adaptador fecha a lacuna usando a API REST da Twilio
 * (Messaging), com credencial em segredo da edge — nunca no banco.
 *
 * SMS e cobrado por mensagem e nao aceita markdown: o texto e curto, sem
 * `*negrito*` e sem o link completo quando ele estoura o limite de segmento.
 */
import type { EmailNotificacao, ResultadoEnvio } from "./notification-email.ts";

export interface SmsConfig {
  /** `TWILIO_ACCOUNT_SID`. */
  accountSid: string | undefined;
  /** `TWILIO_AUTH_TOKEN`. */
  authToken: string | undefined;
  /** `TWILIO_SMS_FROM`: numero E.164 ou Messaging Service SID (`MG...`). */
  from: string | undefined;
  /** URL da API; injetavel no teste. */
  baseUrl?: string;
}

/** Telefone do colaborador: preferencia dele, senao o do perfil. */
export interface DestinoSms {
  telefone?: string;
}

/** Um SMS tem 160 caracteres no primeiro segmento; acima disso a operadora cobra mais. */
export const LIMITE_SMS = 160;

/** Normaliza para E.164 (`+5511999999999`). Sem DDI nao ha como entregar. */
export function normalizarTelefone(bruto: string | undefined | null): string | null {
  if (!bruto) return null;
  const digitos = bruto.replace(/[^\d+]/g, "");
  if (!digitos.startsWith("+")) return null;
  const numero = digitos.slice(1);
  if (numero.length < 10 || numero.length > 15) return null;
  return `+${numero}`;
}

/**
 * Texto do SMS: assunto curto + primeira notificacao, cortado no limite. Quando
 * ha mais de uma notificacao o rodape diz quantas ficaram no portal.
 */
export function montarTextoSms(notificacoes: EmailNotificacao[]): string {
  if (notificacoes.length === 0) return "";
  const [primeira] = notificacoes;
  const restantes = notificacoes.length - 1;
  const cabeca = primeira.title.replace(/\s+/g, " ").trim();
  const corpoLimite = LIMITE_SMS - cabeca.length - 2;
  const corpo = primeira.message.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  let texto = `${cabeca}: ${corpo}`.slice(0, LIMITE_SMS);
  if (corpo.length > corpoLimite) texto = `${cabeca}: ${corpo.slice(0, Math.max(corpoLimite, 0))}…`;
  if (restantes > 0) {
    const rodape = ` +${restantes} no portal`;
    texto = `${texto.slice(0, LIMITE_SMS - rodape.length)}${rodape}`;
  }
  return texto;
}

export async function enviarSmsNotificacoes(
  config: SmsConfig,
  destino: DestinoSms | undefined,
  notificacoes: EmailNotificacao[],
  idempotencyKey: string,
  fetcher: typeof fetch = fetch,
): Promise<ResultadoEnvio> {
  if (!config.accountSid || !config.authToken || !config.from) {
    return { status: "skipped", motivo: "Twilio nao configurado" };
  }
  const telefone = normalizarTelefone(destino?.telefone);
  if (!telefone) return { status: "skipped", motivo: "usuario sem telefone valido em E.164" };
  const texto = montarTextoSms(notificacoes);
  if (!texto) return { status: "skipped", motivo: "sem notificacao" };

  const base = config.baseUrl ?? "https://api.twilio.com";
  const corpo = new URLSearchParams({ To: telefone, Body: texto });
  // Messaging Service aceita `MessagingServiceSid`; numero simples usa `From`.
  if (config.from.startsWith("MG")) corpo.set("MessagingServiceSid", config.from);
  else corpo.set("From", config.from);

  try {
    const resposta = await fetcher(
      `${base}/2010-04-01/Accounts/${encodeURIComponent(config.accountSid)}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${btoa(`${config.accountSid}:${config.authToken}`)}`,
          "Content-Type": "application/x-www-form-urlencoded",
          // A Twilio aceita o header como chave de idempotencia por ate 24h.
          "I-Twilio-Idempotency-Token": idempotencyKey.slice(0, 64),
        },
        body: corpo.toString(),
      },
    );

    if (!resposta.ok) {
      await resposta.body?.cancel().catch(() => {});
      return { status: "error", motivo: `twilio ${resposta.status}` };
    }
    const dados = await resposta.json().catch(() => null) as { sid?: string; status?: string } | null;
    if (!dados?.sid) return { status: "error", motivo: "resposta ilegivel da Twilio" };
    // `queued`/`accepted`/`sending`/`sent` contam como entregue para a fila; o
    // status final chega por webhook de status, fora do escopo desta fila.
    if (dados.status === "failed" || dados.status === "undelivered") {
      return { status: "error", motivo: `twilio status ${dados.status}` };
    }
    return { status: "success" };
  } catch (erro) {
    return { status: "error", motivo: erro instanceof Error ? erro.message : "falha de rede" };
  }
}
