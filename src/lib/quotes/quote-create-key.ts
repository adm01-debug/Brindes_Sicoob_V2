/**
 * Chave de criação idempotente do orçamento.
 *
 * O servidor recusa a segunda criação com a mesma chave e devolve o orçamento
 * já gravado (replay em `QuoteService.create`). Para isso servir de proteção,
 * a chave precisa ser a MESMA em duas situações em que a tela perde estado:
 *
 * 1. a requisição foi gravada mas a resposta se perdeu (queda de rede);
 * 2. a página foi remontada / recarregada antes da confirmação.
 *
 * Um `useRef` cobre só a primeira: remontar a tela zera o ref e a repetição
 * passaria a criar um segundo orçamento. Por isso a chave fica em
 * `sessionStorage`, separada por escopo (usuário + cooperativa + PA), e é
 * apagada assim que o servidor confirma a criação.
 */

const PREFIXO = 'quote-create-key:';

function chaveDeArmazenamento(escopo: string): string {
  return `${PREFIXO}${escopo}`;
}

function gerar(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Devolve a chave de criação do escopo, criando uma na primeira chamada.
 *
 * Sem `escopo` (usuário ainda não autenticado) devolve uma chave nova a cada
 * chamada — não há como distinguir duas criações nesse estado, e persistir
 * uma chave única faria a segunda conta reaproveitar a primeira.
 */
export function lerOuCriarChaveDeCriacao(escopo: string | null): string {
  if (!escopo) return gerar();
  const chave = chaveDeArmazenamento(escopo);
  try {
    const existente = sessionStorage.getItem(chave);
    if (existente) return existente;
    const nova = gerar();
    sessionStorage.setItem(chave, nova);
    return nova;
  } catch {
    // `sessionStorage` indisponível (modo privado, política do navegador):
    // cai para o comportamento anterior, sem persistência entre remontagens.
    return gerar();
  }
}

/** Apaga a chave do escopo após a criação confirmada pelo servidor. */
export function esquecerChaveDeCriacao(escopo: string | null): void {
  if (!escopo) return;
  try {
    sessionStorage.removeItem(chaveDeArmazenamento(escopo));
  } catch {
    // Mesma razão do `catch` acima: nada a fazer, a chave expira com a sessão.
  }
}
