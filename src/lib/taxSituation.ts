/**
 * PLB-10: a situação tributária é declarada pelo vendedor como texto livre
 * ("ICMS incluso", "IPI por conta do cliente"). Persistida como `text[]`; na
 * tela, uma linha por item, separadas por vírgula ou ponto e vírgula.
 */

const SEPARADORES = /[,;\n]+/;

/** Converte o texto digitado em lista limpa, sem item vazio e sem repetição. */
export function parseTaxList(texto: string): string[] {
  const vistos = new Set<string>();
  const itens: string[] = [];
  for (const bruto of texto.split(SEPARADORES)) {
    const item = bruto.trim();
    const chave = item.toLocaleLowerCase('pt-BR');
    if (!item || vistos.has(chave)) continue;
    vistos.add(chave);
    itens.push(item);
  }
  return itens;
}

/** Caminho inverso, para reabrir o formulário de um orçamento já salvo. */
export function formatTaxList(itens: string[] | null | undefined): string {
  return (itens ?? []).filter(Boolean).join(', ');
}