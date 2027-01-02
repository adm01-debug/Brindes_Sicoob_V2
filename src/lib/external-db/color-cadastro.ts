import { logger } from '@/lib/logger';
import { corNaPaleta, type CorClassificada } from '@/lib/paleta-cooperativa';
import { invokeBatchBridge, invokeExternalDb } from './bridge';

export const ERRO_CADASTRO_DE_CORES =
  'Não foi possível conferir as cores aprovadas. Tente de novo.';

/**
 * Cadastro de cores do Gifts: `color_id` da variante → grupo e variação.
 * Falha (ou cadastro vazio) vira erro: sem cadastro não dá para afirmar nada.
 */
export async function fetchCadastroDeCores(): Promise<Map<string, CorClassificada>> {
  try {
    const [variacoes, grupos] = await Promise.all([
      invokeExternalDb<{ id: string; slug: string; group_id: string }>({
        table: 'color_variations',
        operation: 'select',
        select: 'id, slug, group_id',
        filters: { is_active: true },
        limit: 500,
      }),
      invokeExternalDb<{ id: string; slug: string }>({
        table: 'color_groups',
        operation: 'select',
        select: 'id, slug',
        filters: { is_active: true },
        limit: 100,
      }),
    ]);
    if (!variacoes.records?.length || !grupos.records?.length) {
      throw new Error('cadastro de cores vazio');
    }
    const grupoPorId = new Map(grupos.records.map((grupo) => [grupo.id, grupo.slug]));
    return new Map(
      variacoes.records.map((variacao) => [
        variacao.id,
        { variationSlug: variacao.slug, groupSlug: grupoPorId.get(variacao.group_id) },
      ]),
    );
  } catch (error) {
    logger.warn('Não foi possível ler o cadastro de cores:', error);
    throw new Error(ERRO_CADASTRO_DE_CORES);
  }
}

interface VarianteDeCor {
  product_id: string;
  color_id: string | null;
  color_name: string | null;
}

const temCor = (v: { color_id?: string | null; color_name?: string | null }) =>
  Boolean(v.color_id || v.color_name?.trim());

/** Produto com cor cadastrada e nenhuma aprovada. Sem cor cadastrada não entra. */
export function foraDaPaleta(
  variantes: readonly { color_id?: string | null; color_name?: string | null }[],
  cadastro: Map<string, CorClassificada>,
): boolean {
  const comCor = variantes.filter(temCor);
  return (
    comCor.length > 0 &&
    !comCor.some((v) => corNaPaleta(v.color_name, cadastro.get(v.color_id ?? '') ?? {}))
  );
}

function lerVariantes(offset: number, limit: number, contar = false) {
  return {
    table: 'product_variants',
    operation: 'select' as const,
    select: 'product_id, color_id, color_name',
    filters: { is_active: true },
    orderBy: { column: 'id', ascending: true },
    limit,
    offset,
    countMode: contar ? ('exact' as const) : ('none' as const),
  };
}

/** Lê todas as variações ativas; leitura incompleta é erro, nunca lista parcial. */
async function fetchTodasAsVariantes(): Promise<VarianteDeCor[]> {
  const primeira = await invokeExternalDb<VarianteDeCor>(lerVariantes(0, 500, true));
  const linhas = [...(primeira.records ?? [])];
  const total = primeira.count;
  const passo = linhas.length;
  if (typeof total !== 'number' || (total > 0 && !passo)) throw new Error('leitura incompleta');

  const consultas = [];
  for (let offset = passo; offset < total; offset += passo) {
    consultas.push(lerVariantes(offset, passo));
  }
  linhas.push(...(await lerEmLotes<VarianteDeCor>(consultas)));
  if (linhas.length < total) throw new Error('leitura incompleta');
  return linhas;
}

/** A ponte aceita até 10 consultas por lote; uma que falhe derruba a leitura. */
export async function lerEmLotes<T>(
  consultas: Parameters<typeof invokeBatchBridge>[0],
): Promise<T[]> {
  const lotes = [];
  for (let i = 0; i < consultas.length; i += 10) {
    lotes.push(invokeBatchBridge(consultas.slice(i, i + 10)));
  }
  const respostas = (await Promise.all(lotes)).flat();
  return respostas.flatMap((resposta) => {
    if (!resposta.success) throw new Error(resposta.error || 'leitura incompleta');
    return (resposta.data?.records ?? []) as T[];
  });
}

const VALIDADE_MS = 10 * 60 * 1000;
let ocultos: { lidoEm: number; ids: Promise<Set<string>> } | null = null;

async function lerProdutosForaDaPaleta(): Promise<Set<string>> {
  try {
    const [cadastro, variantes] = await Promise.all([
      fetchCadastroDeCores(),
      fetchTodasAsVariantes(),
    ]);
    const porProduto = new Map<string, VarianteDeCor[]>();
    for (const variante of variantes) {
      const lista = porProduto.get(variante.product_id);
      if (lista) lista.push(variante);
      else porProduto.set(variante.product_id, [variante]);
    }
    return new Set(
      [...porProduto].filter(([, lista]) => foraDaPaleta(lista, cadastro)).map(([id]) => id),
    );
  } catch (error) {
    logger.warn('Não foi possível montar a lista de produtos fora da paleta:', error);
    throw new Error(ERRO_CADASTRO_DE_CORES);
  }
}

/** Ids que não podem aparecer; guardado por 10 minutos, falha não é guardada. */
export function fetchProdutosForaDaPaleta(): Promise<Set<string>> {
  if (ocultos && Date.now() - ocultos.lidoEm < VALIDADE_MS) return ocultos.ids;
  const ids = lerProdutosForaDaPaleta();
  const atual = { lidoEm: Date.now(), ids };
  ocultos = atual;
  ids.catch(() => {
    if (ocultos === atual) ocultos = null;
  });
  return ids;
}

export function limparProdutosForaDaPaleta(): void {
  ocultos = null;
}

export async function somenteNaPaleta<T extends { id: string }>(itens: readonly T[]): Promise<T[]> {
  if (!itens.length) return [];
  const fora = await fetchProdutosForaDaPaleta();
  return itens.filter((item) => !fora.has(item.id));
}

/** Das variações lidas do catálogo, só as que têm cor aprovada na paleta. */
export async function variantesComCorAprovada<
  T extends { color_id?: string | null; color_name: string | null },
>(variantes: readonly T[]): Promise<T[]> {
  const cadastro = await fetchCadastroDeCores();
  return variantes.filter(
    (v) => v.color_name && corNaPaleta(v.color_name, cadastro.get(v.color_id ?? '') ?? {}),
  );
}
