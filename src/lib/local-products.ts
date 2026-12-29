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

/** Tamanho do lote ao consultar quais SKUs ja existem na base local. */
export const LOCAL_PRODUCTS_LOOKUP_CHUNK = 200;

/**
 * Quais dos SKUs da planilha ja estao na base local. O upsert grava por cima do registro
 * existente, entao a tela avisa antes: "SKU ja existe, sera atualizado".
 */
export async function listExistingLocalSkus(skus: string[]): Promise<Set<string>> {
  const unique = [...new Set(skus.map((sku) => sku.trim()).filter(Boolean))];
  const found = new Set<string>();
  for (let start = 0; start < unique.length; start += LOCAL_PRODUCTS_LOOKUP_CHUNK) {
    const chunk = unique.slice(start, start + LOCAL_PRODUCTS_LOOKUP_CHUNK);
    const { data, error } = await supabase.from('local_products').select('sku').in('sku', chunk);
    if (error) throw new Error(traduzirErroLocal(error.message));
    for (const item of data ?? []) found.add(item.sku);
  }
  return found;
}

export interface LocalProductNames {
  supplier_name?: string;
  category_name?: string;
}

export function toLocalProductRow(data: ProductFormData, names: LocalProductNames = {}): LocalProductInsert {
  const { images, primary } = imagesOf(data);
  return {
    supplier_name: textOrNull(names.supplier_name),
    category_name: textOrNull(names.category_name),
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

/** Mensagem do Postgres em português, para o relatório da importação. */
export function traduzirErroLocal(message: string): string {
  if (/row-level security/i.test(message)) return 'Sem permissão para gravar na base local (exige supervisor ou acima)';
  if (/violates check constraint/i.test(message)) return 'Valor fora do permitido (preço, estoque, quantidade mínima ou tamanho de SKU/nome)';
  if (/null value in column/i.test(message)) return 'Campo obrigatório vazio ou inválido';
  if (/PGRST205|Could not find the table/i.test(message)) return 'A base local ainda não foi criada no banco';
  return message;
}

async function upsertChunk(chunk: LocalProductInsert[]): Promise<{ skus: Set<string> } | { error: string }> {
  const { data, error } = await supabase.from('local_products').upsert(chunk, { onConflict: 'sku' }).select('sku');
  if (error) return { error: traduzirErroLocal(error.message) };
  return { skus: new Set((data ?? []).map((item) => item.sku)) };
}

/** Lote recusado: tenta linha a linha para apontar só as linhas com problema. */
async function upsertRowByRow(chunk: LocalProductInsert[], result: LocalUpsertResult): Promise<void> {
  for (const row of chunk) {
    const single = await upsertChunk([row]);
    if ('error' in single) result.failed.set(row.sku, single.error);
    else if (single.skus.has(row.sku)) result.saved.add(row.sku);
    else result.failed.set(row.sku, 'O banco não confirmou a gravação');
  }
}

export async function upsertLocalProducts(
  rows: LocalProductInsert[],
  onChunk?: (done: number, total: number) => void,
): Promise<LocalUpsertResult> {
  const result: LocalUpsertResult = { saved: new Set(), failed: new Map() };
  const unique = dedupeBySku(rows);
  for (let start = 0; start < unique.length; start += LOCAL_PRODUCTS_CHUNK) {
    const chunk = unique.slice(start, start + LOCAL_PRODUCTS_CHUNK);
    const response = await upsertChunk(chunk);
    if ('error' in response) {
      await upsertRowByRow(chunk, result);
    } else {
      for (const row of chunk) {
        if (response.skus.has(row.sku)) result.saved.add(row.sku);
        else result.failed.set(row.sku, 'O banco não confirmou a gravação');
      }
    }
    onChunk?.(Math.min(start + chunk.length, unique.length), unique.length);
  }
  return result;
}

/** Quantos registros a aba mostra; acima disso, ela avisa que a lista foi cortada. */
export const LOCAL_PRODUCTS_LIST_LIMIT = 500;

export async function listLocalProducts(): Promise<LocalProduct[]> {
  const { data, error } = await supabase
    .from('local_products')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(LOCAL_PRODUCTS_LIST_LIMIT);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function deleteLocalProduct(id: string): Promise<void> {
  const { error } = await supabase.from('local_products').delete().eq('id', id);
  if (error) throw new Error(error.message);
}
