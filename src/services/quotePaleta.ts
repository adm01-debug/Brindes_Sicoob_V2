import type { QuoteItem } from '@/hooks/quotes/quoteTypes';
import { fetchPromobrindProducts } from '@/lib/external-db';
import { filtrarCoresDaPaleta, mesmaCor } from '@/lib/paleta-cooperativa';

const chave = (item: QuoteItem) =>
  `${item.product_id}|${(item.color_name ?? '').trim().toLowerCase()}`;

/**
 * E408: recusa, antes de gravar, cor que o cadastro do Gifts não põe na paleta.
 * Cor já gravada no orçamento (`jaGravados`) é preservada na edição.
 */
export async function assertCoresAprovadas(
  itens: readonly QuoteItem[],
  jaGravados: readonly QuoteItem[] = [],
): Promise<void> {
  const preservados = new Set(jaGravados.map(chave));
  const conferir = itens.filter((item) => item.color_name?.trim() && !preservados.has(chave(item)));
  if (!conferir.length) return;

  const ids = [...new Set(conferir.map((item) => item.product_id).filter(Boolean))] as string[];
  let produtos;
  try {
    // Sem `ids`, o filtro vazio traria o catálogo inteiro.
    produtos = ids.length
      ? await fetchPromobrindProducts({ filters: { id: ids }, limit: ids.length })
      : [];
  } catch {
    throw new Error('Não foi possível conferir a paleta de cores. Tente salvar de novo.');
  }
  const aprovadas = new Map(
    produtos.map((produto) => [produto.id, filtrarCoresDaPaleta(produto.colors)]),
  );
  const recusadas = conferir.filter(
    (item) =>
      !aprovadas
        .get(item.product_id ?? '')
        ?.some((cor) => typeof cor === 'object' && mesmaCor(cor?.name, item.color_name)),
  );
  if (recusadas.length) {
    const nomes = [...new Set(recusadas.map((item) => item.color_name))].join(', ');
    throw new Error(`Cor fora da paleta aprovada: ${nomes}. Escolha uma cor aprovada.`);
  }
}
