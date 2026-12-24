/**
 * PLB-03 — Correção sugerida explícita ("Você quis dizer…").
 *
 * A busca já é tolerante a erro (`rankProductSearchResults` usa Fuse), mas quando
 * volta vazia o usuário não tem pista do que havia de errado: o termo digitado
 * some e ele repete a mesma busca. Aqui o termo digitado é preservado e devolvido
 * junto de uma sugestão — quem consome exibe os dois lado a lado.
 *
 * Nada é corrigido em silêncio: `original` é sempre exatamente o que foi digitado.
 */
import { normalizeProductSearch } from "./product-search";

export interface SugestaoDeBusca {
  /** Termo exatamente como foi digitado. */
  original: string;
  /** Termo alternativo, já no vocabulário do catálogo. */
  sugerido: string;
  /** De onde veio: dicionário de sinônimos aprovado, ou correção ortográfica. */
  motivo: "sinonimo" | "grafia";
}

/**
 * Vocabulário aprovado do dia a dia da cooperativa → termo do catálogo.
 * Cada par precisa existir no catálogo real; um sinônimo para termo inexistente
 * só troca uma busca vazia por outra.
 */
export const SINONIMOS_DE_BUSCA: Readonly<Record<string, string>> = {
  camiseta: "camisa",
  blusa: "camisa",
  "squeeze": "garrafa",
  garrafinha: "garrafa",
  canecas: "caneca",
  copos: "copo",
  chaveiros: "chaveiro",
  mochilas: "mochila",
  sacolas: "sacola",
  ecobag: "sacola",
  bonés: "bone",
  bones: "bone",
  canetas: "caneta",
  cadernos: "caderno",
  agendas: "agenda",
  guarda: "guarda-chuva",
  guardachuva: "guarda-chuva",
  "guarda-chuvas": "guarda-chuva",
  pen: "pendrive",
  pendrives: "pendrive",
  mousepad: "mouse pad",
  fone: "fone de ouvido",
  "copo-termico": "garrafa termica",
  termica: "garrafa termica",
  caixa: "caixa de som",
  kit: "kit",
};

/** Distância de edição (Levenshtein), com corte em `limite` para não ser custosa. */
function distancia(a: string, b: string, limite: number): number {
  if (Math.abs(a.length - b.length) > limite) return limite + 1;
  let anterior: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const linha: number[] = [i];
    let melhor = i;
    for (let j = 1; j <= b.length; j++) {
      const custo = a[i - 1] === b[j - 1] ? 0 : 1;
      const valor = Math.min((anterior[j] ?? 0) + 1, (linha[j - 1] ?? 0) + 1, (anterior[j - 1] ?? 0) + custo);
      linha.push(valor);
      if (valor < melhor) melhor = valor;
    }
    if (melhor > limite) return limite + 1;
    anterior = linha;
  }
  return anterior[b.length] ?? limite + 1;
}

/**
 * Devolve a melhor sugestão para um termo que voltou vazio, ou `null`.
 *
 * Ordem: sinônimo exato do vocabulário → termo do catálogo mais próximo por
 * grafia. Só sugere algo que realmente existe em `vocabulario`.
 */
export function sugerirCorrecao(
  termoDigitado: string,
  vocabulario: readonly string[],
  sinonimos: Readonly<Record<string, string>> = SINONIMOS_DE_BUSCA,
): SugestaoDeBusca | null {
  const original = termoDigitado.trim();
  const normalizado = normalizeProductSearch(original);
  if (normalizado.length < 2) return null;

  const candidatos = vocabulario.map((valor) => ({ valor, chave: normalizeProductSearch(valor) }));

  const sinonimo = sinonimos[normalizado];
  const doCatalogo = sinonimo
    ? candidatos.find((c) => c.chave === normalizeProductSearch(sinonimo))
    : undefined;
  if (sinonimo && doCatalogo && doCatalogo.chave !== normalizado) {
    return { original, sugerido: doCatalogo.valor, motivo: "sinonimo" };
  }

  const limite = normalizado.length <= 5 ? 1 : 2;
  let melhor: { valor: string; d: number } | null = null;
  for (const candidato of candidatos) {
    if (candidato.chave === normalizado) return null;
    const d = distancia(normalizado, candidato.chave, limite);
    if (d <= limite && (!melhor || d < melhor.d)) melhor = { valor: candidato.valor, d };
  }

  return melhor ? { original, sugerido: melhor.valor, motivo: "grafia" } : null;
}
