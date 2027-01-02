/**
 * useSimilarProducts — Fetches similar products via the external DB.
 * 
 * Strategy:
 * 1. Query `product_relationships` (107k+ cross-supplier pairs) for direct similar matches
 * 2. Fallback: Query `product_group_members` for group-based siblings
 * 3. Last resort: Related products from same supplier/category
 * 
 * All levels use lightweight batch queries (no individual product detail fetches).
 */
import { somenteNaPaleta } from '@/lib/external-db/color-cadastro';
import { useQuery } from '@tanstack/react-query';
import { invokeExternalDb } from '@/lib/external-db';
import type { Product } from '@/types/product-catalog';
import { logger } from '@/lib/logger';
import { resolvePrivateStorageUrlSafe } from '@/lib/private-storage';

export interface SimilarProductItem {
  id: string;
  name: string;
  sku: string;
  price: number;
  image_url: string;
  supplier_name: string;
  category_name: string;
  category_id?: string;
  colors_count?: number;
  stock?: number;
  /** Nomes das tags reais do produto (tabela `tags` via `product_tags`). */
  tags?: string[];
}

/** Lightweight product columns needed for similar product cards */
const SIMILAR_PRODUCT_SELECT = 'id,name,sku,sale_price,primary_image_url,supplier_id,stock_quantity,brand,category_id';

interface LightweightProduct {
  id: string;
  name: string;
  sku: string;
  sale_price: number;
  primary_image_url: string;
  supplier_id: string;
  stock_quantity: number;
  brand: string;
  category_id: string;
}

/** Extrai a lista de `tag_id` de um produto sem falhar quando o campo vem vazio. */
async function fetchProductTagIds(productId: string): Promise<string[]> {
  try {
    const { records } = await invokeExternalDb<{ tag_id: string }>({
      table: 'product_tags',
      operation: 'select',
      select: 'tag_id',
      filters: { product_id: productId },
      limit: 50,
    });
    return [...new Set((records ?? []).map(item => item.tag_id).filter(Boolean))];
  } catch (error) {
    logger.warn('[useSimilarProducts] product_tags query failed:', error);
    return [];
  }
}

/** Nome de cada tag (só o que a base externa tem; nada é inventado). */
async function fetchTagNames(tagIds: string[]): Promise<Map<string, string>> {
  if (tagIds.length === 0) return new Map();
  try {
    const { records } = await invokeExternalDb<{ id: string; name: string }>({
      table: 'tags',
      operation: 'select',
      select: 'id,name',
      filters: { id: tagIds },
      limit: tagIds.length,
    });
    return new Map((records ?? []).filter(tag => tag.name).map(tag => [tag.id, tag.name]));
  } catch (error) {
    logger.warn('[useSimilarProducts] tags query failed:', error);
    return new Map();
  }
}

/**
 * Junta produtos com tags reais que o usuário vê (nome da tag) antes do
 * preenchimento de relacionamento/grupo/fornecedor. Só entra produto com ao
 * menos uma tag em comum — sem tag compartilhada não há recomendação.
 */
async function fetchTaggedProducts(productId: string, limit: number): Promise<SimilarProductItem[]> {
  const tagIds = await fetchProductTagIds(productId);
  if (tagIds.length === 0) return [];

  const { records: links } = await invokeExternalDb<{ product_id: string }>({
    table: 'product_tags',
    operation: 'select',
    select: 'product_id',
    filters: { tag_id: tagIds },
    limit: 200,
  });
  const neighbourIds = [...new Set((links ?? []).map(link => link.product_id).filter(id => id && id !== productId))];
  if (neighbourIds.length === 0) return [];

  const items = await fetchProductsByIds(neighbourIds.slice(0, limit));
  const names = await fetchTagNames(tagIds);
  const nomeadas = await Promise.all(items.map(async (item) => {
    const itemTagIds = await fetchProductTagIds(item.id);
    const compartilhadas = itemTagIds
      .filter(tagId => tagIds.includes(tagId))
      .map(tagId => names.get(tagId))
      .filter((nome): nome is string => Boolean(nome));
    return { item, compartilhadas };
  }));
  return nomeadas
    .filter(({ compartilhadas }) => compartilhadas.length > 0)
    .map(({ item, compartilhadas }) => ({ ...item, tags: compartilhadas }));
}

function mapLightweightToSimilarItem(p: LightweightProduct): SimilarProductItem {
  return {
    id: p.id,
    name: p.name,
    sku: p.sku,
    price: p.sale_price,
    image_url: p.primary_image_url || '/placeholder.svg',
    supplier_name: p.brand || 'Fornecedor',
    category_name: '',
    category_id: p.category_id || undefined,
    colors_count: 0,
    stock: p.stock_quantity || 0,
  };
}

/** Batch-fetch lightweight product data by an array of IDs */
async function fetchProductsByIds(ids: string[]): Promise<SimilarProductItem[]> {
  if (ids.length === 0) return [];

  const { records } = await invokeExternalDb<LightweightProduct>({
    table: 'products',
    operation: 'select',
    select: SIMILAR_PRODUCT_SELECT,
    filters: { id: ids, is_active: true },
    limit: ids.length,
  });

  return (records || [])
    .filter(p => p.sale_price > 0)
    .map(mapLightweightToSimilarItem);
}

async function fetchRelationshipProducts(productId: string): Promise<SimilarProductItem[]> {
  try {
    const { records } = await invokeExternalDb<{ related_product_id: string }>({
      table: 'product_relationships',
      operation: 'select',
      select: 'related_product_id',
      filters: { product_id: productId, relationship_type: 'similar' },
      limit: 50,
    });
    return fetchProductsByIds((records ?? []).map(item => item.related_product_id));
  } catch (error) {
    logger.warn('[useSimilarProducts] product_relationships query failed, trying groups:', error);
    return [];
  }
}

async function fetchGroupProducts(productId: string): Promise<SimilarProductItem[]> {
  try {
    const { records: memberships } = await invokeExternalDb<{ group_id: string }>({
      table: 'product_group_members',
      operation: 'select',
      select: 'group_id',
      filters: { product_id: productId },
      limit: 10,
    });
    const groupIds = [...new Set((memberships ?? []).map(item => item.group_id).filter(Boolean))];
    if (groupIds.length === 0) return [];

    const { records: allMembers } = await invokeExternalDb<{ product_id: string }>({
      table: 'product_group_members',
      operation: 'select',
      select: 'product_id',
      filters: { group_id: `in.(${groupIds.join(',')})` },
      limit: 100,
    });
    const siblingIds = [...new Set(
      (allMembers ?? []).map(item => item.product_id).filter(id => id !== productId),
    )];
    return fetchProductsByIds(siblingIds);
  } catch (error) {
    logger.warn('[useSimilarProducts] product_group_members query failed, using fallback:', error);
    return [];
  }
}

function buildFallbackFilters(supplierId?: string, categoryId?: string): Record<string, unknown> {
  if (supplierId && supplierId !== 'unknown') return { is_active: true, supplier_id: supplierId };
  if (categoryId) return { is_active: true, main_category_id: categoryId };
  return { is_active: true };
}

async function fetchFallbackProducts(
  productId: string,
  supplierId?: string,
  categoryId?: string,
): Promise<SimilarProductItem[]> {
  try {
    const { records } = await invokeExternalDb<LightweightProduct>({
      table: 'products',
      operation: 'select',
      select: SIMILAR_PRODUCT_SELECT,
      filters: buildFallbackFilters(supplierId, categoryId),
      limit: 30,
      orderBy: { column: 'name', ascending: true },
    });
    return (records ?? [])
      .filter(item => item.id !== productId && item.sale_price > 0)
      .map(mapLightweightToSimilarItem);
  } catch (error) {
    logger.warn('[useSimilarProducts] Fallback query failed:', error);
    return [];
  }
}

// Os cards de produtos semelhantes leem `primary_image_url` direto do bridge.
// Registros gravados com upload privado guardam a referencia durável
// `supabase-storage://`, que precisa virar URL assinada antes do <img>.
async function resolveSimilarItemImages(items: SimilarProductItem[]): Promise<SimilarProductItem[]> {
  return Promise.all(items.map(async (item) => {
    if (!item.image_url.startsWith('supabase-storage:')) return item;
    const resolved = await resolvePrivateStorageUrlSafe(item.image_url, 'personalization-images');
    return { ...item, image_url: resolved ?? item.image_url };
  }));
}

async function findSimilarProducts(
  productId: string,
  supplierId?: string,
  categoryId?: string,
): Promise<SimilarProductItem[]> {
  const related = await fetchRelationshipProducts(productId);
  if (related.length > 0) {
    const tagged = await fetchTaggedProducts(productId, related.length);
    const taggedById = new Map(tagged.map(item => [item.id, item]));
    return resolveSimilarItemImages(related.map(item => taggedById.get(item.id) ?? item));
  }
  const tagged = await fetchTaggedProducts(productId, 8);
  if (tagged.length > 0) return resolveSimilarItemImages(tagged);
  const grouped = await fetchGroupProducts(productId);
  const result = grouped.length > 0 ? grouped : await fetchFallbackProducts(productId, supplierId, categoryId);
  return resolveSimilarItemImages(result);
}

export function useSimilarProducts(product: Product | null | undefined) {
  const productId = product?.id;
  const supplierId = product?.supplier?.id;
  const categoryId = product?.category_id;

  return useQuery<SimilarProductItem[]>({
    queryKey: ['similar-products', productId],
    queryFn: async () => {
      if (!productId) return [];
      return somenteNaPaleta(await findSimilarProducts(productId, supplierId, categoryId ?? undefined));
    },
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    enabled: !!product,
  });
}
