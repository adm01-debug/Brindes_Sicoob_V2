import type { QuoteItem } from '@/hooks/quotes/quoteTypes';
import { fetchPromobrindProducts } from '@/lib/external-db';
import { filtrarCoresDaPaleta, mesmaCor } from '@/lib/paleta-cooperativa';

const chave = (item: QuoteItem) =>
  `${item.product_id}|${(item.color_name ?? '').trim().toLowerCase()}`;

/**
 * E408: recusa, antes de gravar, cor fora da paleta e produto sem nenhuma cor
 * aprovada. Item já gravado no orçamento (`jaGravados`) é preservado na edição.
 */
export async function assertCoresAprovadas(
  itens: readonly QuoteItem[],
  jaGravados: readonly QuoteItem[] = [],
): Promise<void> {
  const preservados = new Set(jaGravados.map(chave));
  const conferir = itens.filter((item) => item.product_id && !preservados.has(chave(item)));
  if (!conferir.length) return;

  const ids = [...new Set(conferir.map((item) => item.product_id))] as string[];
  let produtos;
  try {
    produtos = await fetchPromobrindProducts({ filters: { id: ids }, limit: ids.length });
  } catch {
    throw new Error('Não foi possível conferir a paleta de cores. Tente salvar de novo.');
  }
  const porId = new Map(
    produtos.map((produto) => [
      produto.id,
      { todas: produto.colors ?? [], aprovadas: filtrarCoresDaPaleta(produto.colors) },
    ]),
  );
  const recusadas = conferir.filter((item) => {
    const cores = porId.get(item.product_id ?? '');
    // Sem cor escolhida: só recusa produto que tem cor e nenhuma aprovada.
    if (!item.color_name?.trim()) return Boolean(cores?.todas.length && !cores.aprovadas.length);
    return !cores?.aprovadas.some(
      (cor) => typeof cor === 'object' && mesmaCor(cor?.name, item.color_name),
    );
  });
  if (recusadas.length) {
    const nomes = [...new Set(recusadas.map((item) => item.color_name || item.product_name))];
    throw new Error(`Fora da paleta aprovada: ${nomes.join(', ')}. Escolha uma cor aprovada.`);
  }
}
