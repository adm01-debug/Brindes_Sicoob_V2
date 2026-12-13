/**
 * Payload e renderizacao do disparo de newsletter (ADM-03).
 *
 * O admin manda assunto + mensagem em texto; o HTML e montado aqui, com escape.
 * Sem isso, um texto com `<` quebraria o e-mail e um HTML livre do cliente
 * viraria injecao de markup no dominio de envio.
 */

export interface NewsletterPayload {
  subject: string;
  message: string;
  /** Disparar tambem para quem cancelou a inscricao. Default = nao. */
  includeInactive: boolean;
  /** Teto de destinatarios nesta chamada (o resto volta em `remaining`). */
  batchSize: number;
}

export type ParseResult =
  | { ok: true; value: NewsletterPayload }
  | { ok: false; error: string };

export const MAX_SUBJECT_LENGTH = 120;
export const MAX_MESSAGE_LENGTH = 5000;
export const DEFAULT_BATCH_SIZE = 100;
export const MAX_BATCH_SIZE = 200;

function cleanText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n/g, '\n').trim().slice(0, max);
}

export function parseNewsletterPayload(raw: unknown): ParseResult {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'payload_invalido' };
  const body = raw as Record<string, unknown>;

  const subject = cleanText(body.subject, MAX_SUBJECT_LENGTH);
  if (subject.length < 3) return { ok: false, error: 'assunto_curto' };

  const message = cleanText(body.message, MAX_MESSAGE_LENGTH);
  if (message.length < 10) return { ok: false, error: 'mensagem_curta' };

  const requestedBatch = Number(body.batchSize ?? DEFAULT_BATCH_SIZE);
  const batchSize = Number.isFinite(requestedBatch)
    ? Math.min(Math.max(Math.trunc(requestedBatch), 1), MAX_BATCH_SIZE)
    : DEFAULT_BATCH_SIZE;

  return {
    ok: true,
    value: {
      subject,
      message,
      includeInactive: body.includeInactive === true,
      batchSize,
    },
  };
}

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char] ?? char);
}

/** Cada linha do texto vira um paragrafo; linha vazia separa blocos. */
export function renderNewsletterHtml(payload: Pick<NewsletterPayload, 'subject' | 'message'>, recipientName?: string): string {
  const greeting = recipientName ? `<p style="margin:0 0 16px">Ola, ${escapeHtml(recipientName)}.</p>` : '';
  const paragraphs = payload.message
    .split(/\n{2,}/)
    .map((block) => `<p style="margin:0 0 16px">${escapeHtml(block).replace(/\n/g, '<br>')}</p>`)
    .join('');

  return [
    '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#1f2937;max-width:600px">',
    `<h1 style="font-size:20px;margin:0 0 20px">${escapeHtml(payload.subject)}</h1>`,
    greeting,
    paragraphs,
    '<hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0">',
    '<p style="margin:0;font-size:12px;color:#6b7280">Voce recebe este e-mail porque se inscreveu na newsletter da Promo Brindes.</p>',
    '</div>',
  ].join('');
}
