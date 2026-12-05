/**
 * Chave de idempotência do rascunho de orçamento criado a partir de uma
 * mensagem do assistente (Flow).
 *
 * A conversa é remontada a cada abertura do painel, então um `useRef` não
 * serviria: clicar de novo em "Salvar como orçamento" ou reenviar depois de
 * uma queda de rede criaria um segundo rascunho. A chave fica presa à
 * mensagem em `sessionStorage` e é apagada quando o servidor confirma.
 */
const PREFIXO = 'expert-quote-draft:';

function armazenamento(msgId: string): string {
  return `${PREFIXO}${msgId}`;
}

function gerar(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** Devolve a chave da mensagem, criando uma na primeira chamada. */
export function lerOuCriarChaveDeRascunho(msgId: string): string {
  const chave = armazenamento(msgId);
  try {
    const existente = sessionStorage.getItem(chave);
    if (existente) return existente;
    const nova = gerar();
    sessionStorage.setItem(chave, nova);
    return nova;
  } catch {
    // `sessionStorage` indisponível: sem persistência, como antes.
    return gerar();
  }
}

/** Apaga a chave da mensagem após a criação confirmada pelo servidor. */
export function esquecerChaveDeRascunho(msgId: string): void {
  try {
    sessionStorage.removeItem(armazenamento(msgId));
  } catch {
    // Mesma razão do `catch` acima.
  }
}
