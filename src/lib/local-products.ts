/**
 * Base local de produtos (`public.local_products`, banco oficial).
 *
 * Destino da importação em massa por planilha (decisão do dono, 24/12/2026). O catálogo
 * mestre externo segue somente leitura; aqui ficam só os produtos importados no admin.
 * RLS: leitura e escrita para supervisor ou acima (migration 20261224190000).
 */
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';
import type { ProductFormData } from '@/hooks/useProductRegistration';

export type LocalProduct = Database['public']['Tables']['local_products']['Row'];
type LocalProductInsert = Database['public']['Tables']['local_products']['Insert'];

/** Linhas por chamada ao PostgREST. */
export const LOCAL_PRODUCTS_CHUNK = 100;

export interface LocalUpsertResult {
  /** SKUs gravados (inseridos ou atualizados). */
  saved: Set<string>;
  /** SKU -> mensagem, para os que não foram gravados. */
  failed: Map<string, string>;
}

const orNull = <T,>(value: T | undefined | null): T | null => (value === undefined ? null : value);
const textOrNull = (value: string | undefined): string | null => (value ? value : null);

function imagesOf(data: ProductFormData): { images: string[]; primary: string | null } {
  const list = data.images ?? [];
  const images = list.map((img) => img.url).filter(Boolean);
  const primary = list.find((img) => img.is_primary)?.url ?? images[0];
  return { images, primary: orNull(primary) };
}

export function toLocalProductRow(data: ProductFormData): LocalProductInsert {
  const { images, primary } = imagesOf(data);
  return {
    sku: data.sku.trim(),
    name: data.name.trim(),
    sale_price: data.price,
    cost_price: orNull(data.cost_price),
    supplier_id: textOrNull(data.supplier_id),
    category_id: textOrNull(data.category_id),
    description: orNull(data.description),
    brand: orNull(data.brand),
    model: orNull(data.model),
    weight_grams: orNull(data.weight_grams),
    colors: data.colors ?? [],
    materials: data.materials ?? [],
    images,
    primary_image_url: primary,
    stock_quantity: data.stock ?? 0,
    min_quantity: data.min_quantity ?? 1,
  };
}

/** Último registro de cada SKU vence: o Postgres recusa o mesmo SKU duas vezes num upsert. */
function dedupeBySku(rows: LocalProductInsert[]): LocalProductInsert[] {
  const bySku = new Map<string, LocalProductInsert>();
  for (const row of rows) bySku.set(row.sku, row);
  return [...bySku.values()];
}

export async function upsertLocalProducts(rows: LocalProductInsert[]): Promise<LocalUpsertResult> {
  const result: LocalUpsertResult = { saved: new Set(), failed: new Map() };
  const unique = dedupeBySku(rows);
  for (let start = 0; start < unique.length; start += LOCAL_PRODUCTS_CHUNK) {
    const chunk = unique.slice(start, start + LOCAL_PRODUCTS_CHUNK);
    const { data, error } = await supabase
      .from('local_products')
      .upsert(chunk, { onConflict: 'sku' })
      .select('sku');
    if (error) {
      for (const row of chunk) result.failed.set(row.sku, error.message);
      continue;
    }
    const returned = new Set((data ?? []).map((item) => item.sku));
    for (const row of chunk) {
      if (returned.has(row.sku)) result.saved.add(row.sku);
      else result.failed.set(row.sku, 'O banco não confirmou a gravação');
    }
  }
  return result;
}

export async function listLocalProducts(): Promise<LocalProduct[]> {
  const { data, error } = await supabase
    .from('local_products')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(500);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function deleteLocalProduct(id: string): Promise<void> {
  const { error } = await supabase.from('local_products').delete().eq('id', id);
  if (error) throw new Error(error.message);
}
