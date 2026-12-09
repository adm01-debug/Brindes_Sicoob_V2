/**
 * API helpers for kit components and print areas
 */
import { supabase } from '@/integrations/supabase/client';
import { validateFile } from '@/lib/security/file-validation';
import { createPrivateStorageReference, privateStoragePathFromUrl } from '@/lib/private-storage';
import type { KitComponent, PrintArea } from './types';

const EXTERNAL_DB_BRIDGE = 'external-db-bridge';

export async function fetchKitComponents(productId: string): Promise<KitComponent[]> {
  const { data, error } = await supabase.functions.invoke(EXTERNAL_DB_BRIDGE, {
    body: {
      table: 'product_kit_components',
      operation: 'select',
      filters: { kit_product_id: productId },
      limit: 100,
      orderBy: { column: 'display_order', ascending: true },
    },
  });
  if (error) throw new Error(error.message);
  if (!data?.success) throw new Error(data?.error || 'Erro ao buscar componentes');
  return data.data?.records || [];
}

export async function createComponent(payload: Record<string, unknown>): Promise<void> {
  const { data, error } = await supabase.functions.invoke(EXTERNAL_DB_BRIDGE, {
    body: { table: 'product_kit_components', operation: 'insert', data: payload },
  });
  if (error) throw new Error(error.message);
  if (!data?.success) throw new Error(data?.error || 'Erro ao criar componente');
}

export async function updateComponent(id: string, payload: Record<string, unknown>): Promise<void> {
  const { data, error } = await supabase.functions.invoke(EXTERNAL_DB_BRIDGE, {
    body: { table: 'product_kit_components', operation: 'update', id, data: payload },
  });
  if (error) throw new Error(error.message);
  if (!data?.success) throw new Error(data?.error || 'Erro ao atualizar componente');
}

export async function deleteComponent(id: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke(EXTERNAL_DB_BRIDGE, {
    body: { table: 'product_kit_components', operation: 'delete', id },
  });
  if (error) throw new Error(error.message);
  if (!data?.success) throw new Error(data?.error || 'Erro ao excluir componente');
}

export async function fetchPrintAreas(componentId: string): Promise<PrintArea[]> {
  const { data, error } = await supabase.functions.invoke(EXTERNAL_DB_BRIDGE, {
    body: {
      table: 'kit_component_print_areas',
      operation: 'select',
      filters: { kit_component_id: componentId },
      limit: 50,
      orderBy: { column: 'display_order', ascending: true },
    },
  });
  if (error) throw new Error(error.message);
  if (!data?.success) throw new Error(data?.error || 'Erro ao buscar áreas');
  return data.data?.records || [];
}

export async function createPrintArea(payload: Record<string, unknown>): Promise<void> {
  const { data, error } = await supabase.functions.invoke(EXTERNAL_DB_BRIDGE, {
    body: { table: 'kit_component_print_areas', operation: 'insert', data: payload },
  });
  if (error) throw new Error(error.message);
  if (!data?.success) throw new Error(data?.error || 'Erro ao criar área');
}

export async function updatePrintArea(id: string, payload: Record<string, unknown>): Promise<void> {
  const { data, error } = await supabase.functions.invoke(EXTERNAL_DB_BRIDGE, {
    body: { table: 'kit_component_print_areas', operation: 'update', id, data: payload },
  });
  if (error) throw new Error(error.message);
  if (!data?.success) throw new Error(data?.error || 'Erro ao atualizar área');
}

export async function deletePrintArea(id: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke(EXTERNAL_DB_BRIDGE, {
    body: { table: 'kit_component_print_areas', operation: 'delete', id },
  });
  if (error) throw new Error(error.message);
  if (!data?.success) throw new Error(data?.error || 'Erro ao excluir área');
}

// ── Mídia do componente de kit (banco Sicoob + bucket privado `component-media`) ──
//
// O catálogo externo é somente leitura e não tem tabela de mídia de componente;
// a galeria fica em `public.component_media` (RLS: leitura autenticada, escrita is_admin).

export const COMPONENT_MEDIA_BUCKET = 'component-media' as const;
export const COMPONENT_MEDIA_MAX_MB = 5; // file_size_limit do bucket
export const COMPONENT_MEDIA_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.mp4', '.webm'];
export const COMPONENT_MEDIA_MIME_TYPES = [
  'image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm',
];

export interface ComponentMedia {
  id: string;
  component_id: string;
  product_id: string;
  media_type: 'image' | 'video';
  /** Referência privada `supabase-storage://component-media/<path>`; resolver com URL assinada. */
  url: string;
  title: string | null;
  sort_order: number | null;
  is_cover: boolean | null;
}

const MEDIA_COLUMNS = 'id, component_id, product_id, media_type, url, title, sort_order, is_cover';

export function componentMediaTypeOf(file: Pick<File, 'type'>): 'image' | 'video' {
  return file.type.startsWith('video/') ? 'video' : 'image';
}

export async function validateComponentMediaFile(file: File): Promise<string | null> {
  const result = await validateFile(file, {
    maxSizeMb: COMPONENT_MEDIA_MAX_MB,
    allowedExtensions: COMPONENT_MEDIA_EXTENSIONS,
    allowedMimeTypes: COMPONENT_MEDIA_MIME_TYPES,
  });
  return result.valid ? null : (result.error ?? 'Arquivo inválido');
}

export async function fetchComponentMedia(componentId: string): Promise<ComponentMedia[]> {
  const { data, error } = await supabase
    .from('component_media')
    .select(MEDIA_COLUMNS)
    .eq('component_id', componentId)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })
    .limit(100);
  if (error) throw new Error(error.message);
  return (data ?? []) as ComponentMedia[];
}

/** Envia o arquivo ao bucket e grava a linha; se a linha falhar, remove o objeto órfão. */
export async function uploadComponentMedia(params: {
  componentId: string;
  productId: string;
  file: File;
  sortOrder: number;
}): Promise<void> {
  const { componentId, productId, file, sortOrder } = params;
  const validationError = await validateComponentMediaFile(file);
  if (validationError) throw new Error(`${file.name}: ${validationError}`);

  const extension = file.name.split('.').pop()?.toLowerCase() || 'bin';
  const path = `${productId}/${componentId}/${crypto.randomUUID()}.${extension}`;
  const { data: stored, error: uploadError } = await supabase.storage
    .from(COMPONENT_MEDIA_BUCKET)
    .upload(path, file, { cacheControl: '3600', upsert: false, contentType: file.type });
  if (uploadError) throw new Error(`Erro no upload de "${file.name}": ${uploadError.message}`);

  const { error: insertError } = await supabase.from('component_media').insert({
    component_id: componentId,
    product_id: productId,
    media_type: componentMediaTypeOf(file),
    url: createPrivateStorageReference(COMPONENT_MEDIA_BUCKET, stored.path),
    title: file.name,
    sort_order: sortOrder,
    is_cover: false,
  });
  if (insertError) {
    await supabase.storage.from(COMPONENT_MEDIA_BUCKET).remove([stored.path]);
    throw new Error(`Erro ao registrar "${file.name}": ${insertError.message}`);
  }
}

/** Troca a capa de forma atômica (RPC `set_component_media_cover`, uma capa por componente). */
export async function setComponentMediaCover(componentId: string, mediaId: string): Promise<void> {
  const { error } = await supabase.rpc('set_component_media_cover', {
    p_component_id: componentId,
    p_media_id: mediaId,
  });
  if (error) throw new Error(error.message);
}

/** Remove a linha e, em seguida, o objeto do bucket. */
export async function deleteComponentMedia(item: Pick<ComponentMedia, 'id' | 'url'>): Promise<void> {
  const { error } = await supabase.from('component_media').delete().eq('id', item.id);
  if (error) throw new Error(error.message);
  const path = privateStoragePathFromUrl(COMPONENT_MEDIA_BUCKET, item.url);
  if (!path) return;
  const { error: removeError } = await supabase.storage.from(COMPONENT_MEDIA_BUCKET).remove([path]);
  if (removeError) throw new Error(`Mídia removida, mas o arquivo não saiu do armazenamento: ${removeError.message}`);
}
