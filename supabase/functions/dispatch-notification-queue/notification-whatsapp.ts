/**
 * Canal WhatsApp dos avisos: entrega pela porta unica de mensagens do Zapp Web
 * V2 (`external-send-message`), com o contrato `project/audience` que Supply,
 * Singu, DP e Loggi ja usam. O Brindes nao fala com a Evolution nem infere
 * numero: manda telefone ou e-mail do colaborador e o Zapp resolve.
 *
 * Decisao do dono (14/12/2026): todo aviso a colaborador da Promo Brindes sai
 * pelo Zapp. `notification_preferences.whatsapp_enabled` existia na tela desde
 * ADM-27 e nada o consumia - este modulo fecha essa lacuna.
 */
import type { EmailNotificacao, ResultadoEnvio } from "./notification-email.ts";

export interface WhatsappConfig {
  /** URL da porta de envio do Zapp (`ZAPP_MENSAGENS_URL`). */
  url: string | undefined;
  /** Segredo unico do contrato antigo (`ZAPP_MENSAGENS_SECRET`, header `x-cron-secret`). */
  secret: string | undefined;
}

/** Cliente do Brindes no cadastro de integracoes do Zapp. */
export const PROJETO_ZAPP = "brindes_sicoob";

export interface DestinoWhatsapp {
  /** Telefone do perfil (`profiles.phone`), quando o colaborador cadastrou. */
  telefone?: string;
  /** E-mail: o Zapp resolve para o telefone de `contacts`; nunca se infere numero. */
  email?: string;
}

/** Texto do recado. Sem HTML: WhatsApp usa `*negrito*`, nao `<strong>`. */
export function montarTexto(notificacoes: EmailNotificacao[]): string {
  return notificacoes
    .map((n) => {
      const link = n.action_url ? `\n${n.action_url}` : "";
      return `*${n.title}*\n${n.message}${link}`;
    })
    .join("\n\n");
}

export async function enviarWhatsappNotificacoes(
  config: WhatsappConfig,
  destino: DestinoWhatsapp | undefined,
  notificacoes: EmailNotificacao[],
  requestId: string,
  fetcher: typeof fetch = fetch,
): Promise<ResultadoEnvio> {
  // Sem URL ou sem segredo o canal fica desligado: a porta do Zapp responde 401
  // quando o segredo esta vazio (nunca abre por falta de configuracao).
  if (!config.url || !config.secret) {
    return { status: "skipped", motivo: "ZAPP_MENSAGENS_URL/SECRET nao configurados" };
  }
  if (!destino || (!destino.telefone && !destino.email)) {
    return { status: "skipped", motivo: "usuario sem telefone nem e-mail" };
  }
  if (notificacoes.length === 0) return { status: "skipped", motivo: "sem notificacao" };

  const destinatario = destino.telefone ? { phone: destino.telefone } : { email: destino.email };

  try {
    const resposta = await fetcher(config.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-cron-secret": config.secret,
      },
      body: JSON.stringify({
        action: "send",
        project: PROJETO_ZAPP,
        audience: "collaborator",
        text: montarTexto(notificacoes),
        request_id: requestId,
        recipients: [destinatario],
      }),
    });

    if (!resposta.ok) {
      await resposta.body?.cancel().catch(() => {});
      return { status: "error", motivo: `zapp ${resposta.status}` };
    }
    const dados = await resposta.json().catch(() => null) as
      | { delivered?: number; failed?: number; duplicate?: number }
      | null;
    if (dados === null) return { status: "error", motivo: "resposta ilegivel do Zapp" };
    const entregues = typeof dados.delivered === "number" ? dados.delivered : 0;
    const duplicado = (typeof dados.duplicate === "number" ? dados.duplicate : 0) > 0;
    // `ok: false` no lote (destinatario sem telefone no Zapp) nao pode virar
    // sucesso silencioso: o log da fila precisa dizer que nada saiu.
    if (entregues === 0 && !duplicado) return { status: "error", motivo: "nao entregue pelo Zapp" };
    return { status: "success" };
  } catch (erro) {
    return { status: "error", motivo: erro instanceof Error ? erro.message : String(erro) };
  }
}