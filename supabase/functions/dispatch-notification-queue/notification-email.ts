/**
 * Envio de e-mail de notificação via Resend, reaproveitando o mesmo
 * provedor e idempotência dos relatórios agendados.
 */
export interface EmailNotificacao {
  id: string;
  title: string;
  message: string;
  action_url?: string | null;
}

function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function montarHtml(notificacoes: EmailNotificacao[]): string {
  const itens = notificacoes
    .map(n => {
      const link = n.action_url
        ? `<p style="margin:8px 0 0"><a href="${escaparHtml(n.action_url)}">Abrir no portal</a></p>`
        : "";
      return `<li style="margin-bottom:16px"><strong>${escaparHtml(n.title)}</strong><br/>${escaparHtml(n.message)}${link}</li>`;
    })
    .join("");
  return `<div style="font-family:sans-serif"><h2>Notificações</h2><ul>${itens}</ul></div>`;
}

export interface ResultadoEnvio {
  status: "success" | "skipped" | "error";
  motivo?: string;
}

export async function enviarEmailNotificacoes(
  apiKey: string | undefined,
  destino: string | undefined,
  assunto: string,
  notificacoes: EmailNotificacao[],
  idempotencyKey: string,
  fetcher: typeof fetch = fetch,
): Promise<ResultadoEnvio> {
  if (!apiKey) return { status: "skipped", motivo: "RESEND_API_KEY nao configurada" };
  if (!destino) return { status: "skipped", motivo: "usuario sem e-mail" };

  const resposta = await fetcher("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey.slice(0, 256),
    },
    body: JSON.stringify({
      from: "Promo Gifts <noreply@promogifts.com.br>",
      to: [destino],
      subject: assunto,
      html: montarHtml(notificacoes),
    }),
  });

  if (resposta.ok || resposta.status === 409) return { status: "success" };
  return { status: "error", motivo: `Resend ${resposta.status}` };
}
