/**
 * FE-061: regra de comparação de preço dos watchers de favoritos.
 *
 * Extraída do handler para ser testável sem banco. A causa do defeito estava
 * aqui: o filtro por `price_at_save IS NOT NULL` acontecia na consulta, então
 * favorito sem snapshot nunca era lido, nunca recebia ponto base e nunca
 * gerava alerta -- para sempre, não só uma vez.
 */

export interface PrecoAtual {
  name: string;
  price: number;
}

export interface QuedaDetectada {
  name: string;
  pct: number;
  productId: string;
  listId: string;
}

export function quedaSignificativa(
  precoAtual: number,
  precoSalvo: number,
  limiarPct: number,
): boolean {
  if (!Number.isFinite(precoAtual) || !Number.isFinite(precoSalvo) || precoSalvo <= 0) return false;
  const diffPct = ((precoAtual - precoSalvo) / precoSalvo) * 100;
  return diffPct <= -Math.abs(limiarPct);
}

/**
 * Itens que ainda não têm `price_at_save` e podem receber o preço de hoje como
 * ponto base. Item cujo produto não está no catálogo fica de fora: sem preço
 * conhecido não há referência para gravar.
 */
export function selecionarSemSnapshot<
  T extends { product_id: string; price_at_save: number | null },
>(items: readonly T[], catalogo: ReadonlyMap<string, PrecoAtual>): T[] {
  return items.filter((item) => !item.price_at_save && catalogo.has(item.product_id));
}

export function agruparQuedasPorUsuario<
  T extends { user_id: string; list_id: string; product_id: string; price_at_save: number | null },
>(
  items: readonly T[],
  catalogo: ReadonlyMap<string, PrecoAtual>,
  limiarPct: number,
): { porUsuario: Map<string, QuedaDetectada[]>; totalQuedas: number } {
  const porUsuario = new Map<string, QuedaDetectada[]>();
  let totalQuedas = 0;

  for (const item of items) {
    const atual = catalogo.get(item.product_id);
    if (!atual || !item.price_at_save) continue;
    if (!quedaSignificativa(atual.price, item.price_at_save, limiarPct)) continue;

    totalQuedas++;
    const diffPct = ((atual.price - item.price_at_save) / item.price_at_save) * 100;
    const lista = porUsuario.get(item.user_id) ?? [];
    lista.push({
      name: atual.name,
      pct: Math.abs(diffPct),
      productId: item.product_id,
      listId: item.list_id,
    });
    porUsuario.set(item.user_id, lista);
  }

  return { porUsuario, totalQuedas };
}