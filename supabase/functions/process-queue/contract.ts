/**
 * F-057#3: contrato da fila de notificacoes agendadas.
 *
 * Isolado do handler para poder ser testado sem rede: o worker recebe linhas de
 * `claim_scheduled_notification` e precisa recusar qualquer coisa que nao consiga
 * entregar, devolvendo a linha como falha em vez de vazar para o provedor.
 */

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const LOTE_MAXIMO = 5;
export const ORCAMENTO_MS = 20_000;

export interface NotificacaoReservada {
  id: string;
  lease_token: string;
  user_id: string | null;
  channel: string;
  payload: Record<string, unknown>;
}

export interface ResultadoEntrega {
  outcome: 'sent' | 'retry' | 'uncertain' | 'failed';
  errorCode?: string;
  providerResponse?: Record<string, unknown>;
}

export function texto(valor: unknown, maximo: number): string {
  return typeof valor === 'string' ? valor.slice(0, maximo) : '';
}

export function reservadaValida(bruto: unknown): NotificacaoReservada | null {
  if (!bruto || typeof bruto !== 'object') return null;
  const linha = bruto as Record<string, unknown>;
  if (typeof linha.id !== 'string' || !UUID.test(linha.id)) return null;
  if (typeof linha.lease_token !== 'string' || !UUID.test(linha.lease_token)) return null;
  if (typeof linha.channel !== 'string' || linha.channel.length === 0) return null;
  const payload = linha.payload as Record<string, unknown> | null;
  if (!payload || typeof payload !== 'object') return null;
  if (texto(payload.title, 200).length === 0) return null;
  if (texto(payload.message, 4000).length === 0) return null;
  return {
    id: linha.id,
    lease_token: linha.lease_token,
    channel: linha.channel,
    user_id: typeof linha.user_id === 'string' ? linha.user_id : null,
    payload,
  };
}

export function ehCanalPush(channel: string): boolean {
  return channel === 'push' || channel === 'web_push';
}

/** URL so vira link se for http(s) absoluta: payload e dado gravado, nao codigo. */
export function linkSeguro(url: unknown): string | null {
  const valor = texto(url, 2048);
  return /^https?:\/\//i.test(valor) ? valor : null;
}

export function corpoEmail(payload: Record<string, unknown>): string {
  const titulo = texto(payload.title, 200);
  const mensagem = texto(payload.message, 4000);
  const link = linkSeguro(payload.action_url);
  const ancora = link ? `<p style="margin:24px 0"><a href="${link}">Abrir no sistema</a></p>` : '';
  return `<div style="font-family:Arial,sans-serif;font-size:15px;color:#1a1a1a">`
    + `<h2 style="font-size:18px;margin:0 0 12px">${titulo}</h2>`
    + `<p style="margin:0 0 16px;white-space:pre-line">${mensagem}</p>${ancora}`
    + `</div>`;
}
