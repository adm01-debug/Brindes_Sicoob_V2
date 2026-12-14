/**
 * Canal WhatsApp dos avisos: entrega pelo Zapp Web V2 (`zapp-notify`), que e a
 * porta unica de recado de maquina do ecossistema. O Brindes nao fala com a
 * Evolution: manda `{ to, text }` e o Zapp resolve instancia e token.
 *
 * Decisao do dono (14/12/2026): todo aviso a colaborador da Promo Brindes sai
 * pelo Zapp. `notification_preferences.whatsapp_enabled` existia na tela desde
 * ADM-27 e nada o consumia - este modulo fecha essa lacuna.
 */
import type { EmailNotificacao, ResultadoEnvio } from "./notification-email.ts";

export interface WhatsappConfig {
  /** URL da edge `zapp-notify` no projeto do Zapp. */
  url: string | undefined;
  /** Segredo compartilhado com o Zapp (`x-zapp-notify-secret`). */
  secret: string | undefined;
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
  destino: string | undefined,
  notificacoes: EmailNotificacao[],
  fetcher: typeof fetch = fetch,
): Promise<ResultadoEnvio> {
  // Sem URL ou sem segredo o canal fica desligado: `zapp-notify` recusa tudo
  // quando o segredo esta vazio (fail-closed), entao tentar seria erro certo.
  if (!config.url || !config.secret) return { status: "skipped", motivo: "ZAPP_NOTIFY_URL/SECRET nao configurados" };
  if (!destino) return { status: "skipped", motivo: "usuario sem telefone" };
  if (notificacoes.length === 0) return { status: "skipped", motivo: "sem notificacao" };

  const resposta = await fetcher(config.url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-zapp-notify-secret": config.secret,
    },
    body: JSON.stringify({ to: destino, text: montarTexto(notificacoes) }),
  });

  if (resposta.ok) return { status: "success" };
  return { status: "error", motivo: `zapp-notify ${resposta.status}` };
}
