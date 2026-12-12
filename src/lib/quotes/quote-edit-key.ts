/**
 * Chave de idempotência da EDIÇÃO do orçamento (SIC-051).
 *
 * A criação já tinha chave; a edição não. Sem ela, uma resposta perdida entre o
 * UPDATE no servidor e o navegador fazia o vendedor repetir o salvamento e criar
 * itens duplicados.
 *
 * A chave acompanha o CONTEÚDO enviado, não o tempo:
 * - retry do mesmo conteúdo reaproveita a chave e o servidor devolve o
 *   orçamento já gravado, sem reexecutar a escrita;
 * - conteúdo novo (o vendedor mexeu no orçamento) ganha chave nova, senão o
 *   servidor recusaria a gravação como "chave reutilizada com conteúdo
 *   diferente".
 */

export interface ChaveDeEdicao {
  fingerprint: string;
  key: string;
}

function gerar(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Identifica o conteúdo de uma gravação de edição. O separador `\u001f` evita
 * que duas combinações diferentes gerem o mesmo texto por concatenação.
 */
export function fingerprintDeEdicao(
  quoteId: string,
  quote: unknown,
  items: unknown,
): string {
  return `${quoteId}\u001f${JSON.stringify(quote)}\u001f${JSON.stringify(items)}`;
}

/**
 * Devolve a chave vigente: mantém a anterior quando o conteúdo é o mesmo e cria
 * uma nova quando o conteúdo mudou.
 */
export function chaveDeEdicao(
  current: ChaveDeEdicao | null,
  fingerprint: string,
): ChaveDeEdicao {
  if (current?.fingerprint === fingerprint) return current;
  return { fingerprint, key: gerar() };
}