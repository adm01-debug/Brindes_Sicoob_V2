/**
 * Hook: All state and handlers for ProductImageGallery.
 * 
 * Improvement: strictly typed event handling for drag-and-drop operations 
 * and improved bulk update performance via optimized batch processing.
 */
import { isNullish } from "@/components/admin/utils/nullish";
import { useState, useRef, useCallback, useMemo, type ChangeEvent, type DragEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { UPLOAD_EXTENSIONS } from '@/lib/upload-extensions';
import { logger } from '@/lib/logger';
import {
  canonicalPrivateStorageValue,
  createPrivateStorageReference,
  privateStoragePathFromUrl,
} from '@/lib/private-storage';
import { type ExternalImage, type FilterMode, type VariantInfo, type GalleryStats, IMAGE_TYPES } from "./types";

const EXTERNAL_IMAGES_QUERY_KEY = 'product-images-ext';
const EXTERNAL_DB_BRIDGE = 'external-db-bridge';
const FILE_EXTENSION_SEPARATOR = '.';
const IMAGE_STORAGE_BUCKET = 'personalization-images';

interface UseProductImageGalleryProps {
  images: string[];
  onChange: (images: string[]) => void;
  folder: string;
  productId?: string;
}

function matchesImageFilters(
  url: string,
  externalImages: Map<string, ExternalImage>,
  typeFilter: string,
  filterMode: FilterMode,
): boolean {
  const image = externalImages.get(url);
  if (!image) return filterMode === 'all' && typeFilter === 'all';
  if (typeFilter !== 'all' && (image.image_type || 'untyped') !== typeFilter) return false;
  const variantKey = image.supplier_code || image.variant_id;
  if (filterMode === 'general') return !variantKey;
  if (filterMode === 'by-variant') return Boolean(variantKey);
  if (filterMode !== 'all') return variantKey === filterMode;
  return true;
}

function resolveVariant(variants: Map<string, VariantInfo>, code: string): VariantInfo | null {
  return code === 'none' ? null : variants.get(code) ?? null;
}

function nextDisplayOrder(images: ExternalImage[]): number {
  if (images.length === 0) return 0;
  return Math.max(...images.map(image => image.display_order || 0)) + 1;
}

interface ExternalImagePayloadInput {
  productId: string;
  url: string;
  imageType: string;
  primary: boolean;
  order: number;
  variant: VariantInfo | null;
}

function externalImagePayload({ productId, url, imageType, primary, order, variant }: ExternalImagePayloadInput): Record<string, unknown> {
  return {
    product_id: productId,
    url_cdn: url,
    url_original: url,
    image_type: imageType,
    is_primary: primary,
    is_og_image: false,
    display_order: order,
    is_active: true,
    supplier_code: variant?.supplier_code ?? null,
    variant_id: variant?.id ?? null,
    alt_text: null,
  };
}

async function uploadFilesSequentially(
  files: File[],
  upload: (file: File) => Promise<string | null>,
  onProgress: (value: number) => void,
): Promise<string[]> {
  const urls: string[] = [];
  for (let index = 0; index < files.length; index++) {
    onProgress(index + 1);
    const file = files[index];
    if (!file) continue;
    const url = await upload(file);
    if (url) urls.push(url);
  }
  return urls;
}

type ImageRecordResult = { ok: true } | { ok: false; error: string };
interface PersistedImageResult { url: string; result: ImageRecordResult }

function uploadVariantLabel(code: string, variants: Map<string, VariantInfo>): string | null {
  if (code === 'none') return null;
  const variant = variants.get(code);
  return variant?.color_name || variant?.name || code;
}

function uploadTypeLabel(type: string): string {
  return IMAGE_TYPES.find(candidate => candidate.value === type)?.label || type;
}

function partitionPersistenceResults(results: PersistedImageResult[]) {
  return {
    succeeded: results.filter(item => item.result.ok).map(item => item.url),
    failed: results.filter((item): item is PersistedImageResult & { result: { ok: false; error: string } } => !item.result.ok),
  };
}

function showUploadResult(succeeded: string[], failed: PersistedImageResult[], variantLabel: string | null, typeLabel: string): void {
  if (failed.length === 0) {
    const variantSuffix = variantLabel ? ` → ${variantLabel}` : '';
    toast.success(`${succeeded.length} imagem(ns) enviada(s)${variantSuffix} (${typeLabel})`);
    return;
  }
  if (succeeded.length > 0) {
    toast.warning(`${succeeded.length} imagem(ns) enviada(s), ${failed.length} falharam no vínculo (${typeLabel})`);
    return;
  }
  const firstError = failed[0]?.result;
  toast.error(`Falha ao vincular imagens: ${firstError && !firstError.ok ? firstError.error : 'erro desconhecido'}`);
}

function buildAltText(
  image: ExternalImage,
  index: number,
  template: string,
  variants: Map<string, VariantInfo>,
): string {
  const typeLabel = IMAGE_TYPES.find(type => type.value === image.image_type)?.label || image.image_type || 'Imagem';
  const variantKey = image.supplier_code || image.variant_id || '';
  const variantLabel = variantKey ? variants.get(variantKey)?.color_name || '' : '';
  return template
    .replace('{tipo}', typeLabel)
    .replace('{cor}', variantLabel)
    .replace('{n}', String(index + 1));
}

export function useProductImageGallery({ images, onChange, folder, productId }: UseProductImageGalleryProps) {
  const queryClient = useQueryClient();
  const [isUploading, setIsUploading] = useState(false);
  const [uploadCount, setUploadCount] = useState(0);
  const [uploadProgress, setUploadProgress] = useState(0); // current file index
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [uploadVariant, setUploadVariant] = useState<string>('none');
  const [uploadImageType, setUploadImageType] = useState<string>('gallery');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedUrls, setSelectedUrls] = useState<Set<string>>(new Set());
  const [bulkMode, setBulkMode] = useState(false);
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);
  const [isDragOverZone, setIsDragOverZone] = useState(false);

  // Delete confirmation state
  const [deleteConfirm, setDeleteConfirm] = useState<{ type: 'single' | 'bulk'; url?: string } | null>(null);

  // Fetch external images
  const { data: externalImages = [], isLoading: isLoadingExt } = useQuery<ExternalImage[]>({
    queryKey: [EXTERNAL_IMAGES_QUERY_KEY, productId],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke(EXTERNAL_DB_BRIDGE, {
        body: { table: 'product_images', operation: 'select', filters: { product_id: productId }, limit: 200, orderBy: { column: 'display_order', ascending: true } },
      });
      if (error) return [];
      return data?.data?.records || [];
    },
    enabled: !!productId,
    staleTime: 2 * 60 * 1000,
  });

  // Fetch variants
  const { data: variants = [] } = useQuery<VariantInfo[]>({
    queryKey: ['product-variants-for-gallery', productId],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke(EXTERNAL_DB_BRIDGE, {
        body: { table: 'product_variants', operation: 'select', select: 'id, name, color_name, color_hex, color_code', filters: { product_id: productId, is_active: true }, limit: 200, orderBy: { column: 'name', ascending: true } },
      });
      if (error) return [];
      const records = data?.data?.records || [];
      return records.map((r: Record<string, unknown>) => ({
        id: String(r.id),
        name: String(r.name ?? r.color_name ?? 'Variação'),
        color_name: (r.color_name as string) ?? null,
        color_hex: (r.color_hex as string) ?? null,
        supplier_code: !isNullish(r.color_code) ? String(r.color_code) : undefined,
      }));
    },
    enabled: !!productId,
    staleTime: 5 * 60 * 1000,
  });

  const extImageMap = useMemo(() => {
    const map = new Map<string, ExternalImage>();
    externalImages.forEach(img => {
      // O formulário recebe as imagens já canonizadas (`supabase-storage://…`),
      // mas os registros mantêm a URL original. Indexar as duas formas evita
      // perder metadados e desativação do registro ao remover a imagem.
      [img.url_cdn, img.url_original, img.url].forEach((candidate) => {
        if (!candidate) return;
        map.set(candidate, img);
        const canonical = canonicalPrivateStorageValue(candidate, 'personalization-images');
        if (canonical) map.set(canonical, img);
      });
    });
    return map;
  }, [externalImages]);

  const stats: GalleryStats = useMemo(() => {
    const byType = new Map<string, number>();
    const byVariant = new Map<string, number>();
    let withAlt = 0;
    let withoutVariant = 0;
    externalImages.forEach(img => {
      byType.set(img.image_type || 'untyped', (byType.get(img.image_type || 'untyped') || 0) + 1);
      const varKey = img.supplier_code || img.variant_id;
      if (varKey) byVariant.set(varKey, (byVariant.get(varKey) || 0) + 1);
      else withoutVariant++;
      if (img.alt_text) withAlt++;
    });
    return { byType, byVariant, withAlt, withoutVariant, total: externalImages.length };
  }, [externalImages]);

  const variantMap = useMemo(() => {
    const map = new Map<string, VariantInfo>();
    variants.forEach(v => { if (v.id) map.set(v.id, v); if (v.supplier_code) map.set(v.supplier_code, v); });
    return map;
  }, [variants]);

  // Count images per variant for upload selector
  const variantImageCounts = useMemo(() => {
    const counts = new Map<string, number>();
    externalImages.forEach(img => {
      const key = img.supplier_code || img.variant_id;
      if (key) counts.set(key, (counts.get(key) || 0) + 1);
    });
    return counts;
  }, [externalImages]);

  const filteredImages = useMemo(() => {
    let filtered = [...images];
    if (typeFilter !== 'all' || filterMode !== 'all') {
      filtered = filtered.filter(url => matchesImageFilters(url, extImageMap, typeFilter, filterMode));
    }
    return filtered;
  }, [images, filterMode, typeFilter, extImageMap]);

  const activeTypes = useMemo(() => {
    const types = new Set<string>();
    externalImages.forEach(img => types.add(img.image_type || 'untyped'));
    return types;
  }, [externalImages]);

  // Handlers
  const updateExternalImageMeta = useCallback(async (imgUrl: string, data: { alt_text: string; image_type: string; caption: string }) => {
    const ext = extImageMap.get(imgUrl);
    if (!ext?.id) { toast.error('Imagem não encontrada no banco externo'); return; }
    try {
      const { error } = await supabase.functions.invoke(EXTERNAL_DB_BRIDGE, {
        body: { table: 'product_images', operation: 'update', id: ext.id, data: { alt_text: data.alt_text.trim() || null, image_type: data.image_type || 'main', caption: data.caption.trim() || null } },
      });
      if (error) throw new Error(error.message);
      toast.success('Metadados atualizados');
      setEditingIndex(null);
      if (productId) queryClient.invalidateQueries({ queryKey: [EXTERNAL_IMAGES_QUERY_KEY, productId] });
    } catch (err) { toast.error(err instanceof Error ? err.message : 'Erro ao atualizar'); }
  }, [extImageMap, productId, queryClient]);

  const uploadFile = useCallback(async (file: File): Promise<string | null> => {
    if (!file.type.startsWith('image/')) { toast.error(`"${file.name}" não é uma imagem válida`); return null; }
    if (file.size > 5 * 1024 * 1024) { toast.error(`"${file.name}" excede 5MB`); return null; }

    // Validate minimum dimensions
    const minDim = await new Promise<boolean>((resolve) => {
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(img.src);
        resolve(img.width >= 200 && img.height >= 200);
      };
      img.onerror = () => { URL.revokeObjectURL(img.src); resolve(true); }; // allow if can't check
      img.src = URL.createObjectURL(file);
    });
    if (!minDim) { toast.error(`"${file.name}" tem resolução muito baixa (mínimo 200×200px)`); return null; }

    const fileExt = file.name.split(FILE_EXTENSION_SEPARATOR).pop();
    const fileName = `${folder}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
    const { data, error } = await supabase.storage.from(IMAGE_STORAGE_BUCKET).upload(fileName, file, { cacheControl: '3600', upsert: false });
    if (error) { toast.error(`Erro ao enviar "${file.name}"`); return null; }
    return createPrivateStorageReference(IMAGE_STORAGE_BUCKET, data.path);
  }, [folder]);

  const removeStorageFileByUrl = useCallback(async (url: string) => {
    const storagePath = privateStoragePathFromUrl(IMAGE_STORAGE_BUCKET, url);
    if (!storagePath) return;
    await supabase.storage.from(IMAGE_STORAGE_BUCKET).remove([storagePath]);
  }, []);

  const createExternalImageRecord = useCallback(async (url: string, variantCode: string, imageType: string, shouldBePrimary: boolean): Promise<ImageRecordResult> => {
    if (!productId) return { ok: true };
    try {
      const variant = resolveVariant(variantMap, variantCode);
      const nextOrder = nextDisplayOrder(externalImages);
      const { data, error } = await supabase.functions.invoke(EXTERNAL_DB_BRIDGE, ({
        body: { table: 'product_images', operation: 'insert', data: externalImagePayload({ productId, url, imageType, primary: shouldBePrimary, order: nextOrder, variant }) },
      }));
      if (error) throw new Error(error.message || 'Falha ao registrar imagem no banco externo');
      if (!data?.success) throw new Error(data?.error || 'Falha ao registrar imagem no banco externo');
      return { ok: true };
    } catch (err) {
      const message = (err instanceof Error ? err.message : 'Erro ao criar registro no BD externo');
      logger.warn('Erro ao criar registro no BD externo:', message);
      return { ok: false, error: message };
    }
  }, [productId, variantMap, externalImages]);

  const processUploadBatch = useCallback(async (files: File[]) => {
    if (files.length === 0) return;
    setIsUploading(true);
    setUploadCount(files.length);
    setUploadProgress(0);
    try {
      const uploadedUrls = await uploadFilesSequentially(files, uploadFile, setUploadProgress);
      if (uploadedUrls.length === 0) return;
      const variantLabel = uploadVariantLabel(uploadVariant, variantMap);
      const typeLabel = uploadTypeLabel(uploadImageType);
      if (!productId) { onChange([...images, ...uploadedUrls]); toast.success(`${uploadedUrls.length} imagem(ns) enviada(s) (${typeLabel})`); return; }
      const hasPrimaryAlready = externalImages.some(img => img.is_primary);
      const persistResults = await Promise.all(uploadedUrls.map(async (url, index) => ({ url, result: await createExternalImageRecord(url, uploadVariant, uploadImageType, uploadImageType === 'main' && !hasPrimaryAlready && index === 0) })));
      const { succeeded, failed } = partitionPersistenceResults(persistResults);
      if (failed.length > 0) await Promise.all(failed.map(item => removeStorageFileByUrl(item.url)));
      if (succeeded.length > 0) { onChange([...images, ...succeeded]); queryClient.invalidateQueries({ queryKey: [EXTERNAL_IMAGES_QUERY_KEY, productId] }); }
      showUploadResult(succeeded, failed, variantLabel, typeLabel);
    } finally {
      setIsUploading(false);
      setUploadCount(0);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, [images, onChange, productId, uploadVariant, uploadImageType, variantMap, createExternalImageRecord, externalImages, queryClient, removeStorageFileByUrl, uploadFile]);

  const handleFilesChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const aceitos = files.filter((file) => {
      const extensao = file.name.split('.').pop()?.toLowerCase() ?? '';
      if (UPLOAD_EXTENSIONS.includes(extensao)) return true;
      toast.error(`"${file.name}" tem formato não aceito. Use: ${UPLOAD_EXTENSIONS.join(', ')}.`);
      return false;
    });
    await processUploadBatch(aceitos);
  };

  // P0 FIX: handleRemove now soft-deletes in external DB + cleans storage
  const handleRemove = useCallback(async (url: string) => {
    // Remove from local array
    onChange(images.filter(i => i !== url));

    // Soft-delete in external DB
    const ext = extImageMap.get(url);
    if (ext?.id && productId) {
      try {
        await supabase.functions.invoke(EXTERNAL_DB_BRIDGE, {
          body: { table: 'product_images', operation: 'update', id: ext.id, data: { is_active: false } },
        });
        queryClient.invalidateQueries({ queryKey: [EXTERNAL_IMAGES_QUERY_KEY, productId] });
      } catch (err) {
        logger.warn('Erro ao desativar imagem no BD externo:', err);
      }
    }

    // Clean storage
    await removeStorageFileByUrl(url);
    toast.success('Imagem removida');
  }, [images, onChange, extImageMap, productId, queryClient, removeStorageFileByUrl]);

  // P0 FIX: handleSetPrimary now persists is_primary in external DB
  const handleSetPrimary = useCallback(async (url: string) => {
    const idx = images.indexOf(url);
    if (idx <= 0) return;
    const newImages = [...images];
    const [moved] = newImages.splice(idx, 1);
    if (!moved) return;
    newImages.unshift(moved);
    onChange(newImages);

    if (productId) {
      try {
        // Clear is_primary from all images for this product
        const currentPrimary = externalImages.find(img => img.is_primary);
        if (currentPrimary?.id) {
          await supabase.functions.invoke(EXTERNAL_DB_BRIDGE, {
            body: { table: 'product_images', operation: 'update', id: currentPrimary.id, data: { is_primary: false } },
          });
        }
        // Set new primary
        const newPrimaryExt = extImageMap.get(url);
        if (newPrimaryExt?.id) {
          await supabase.functions.invoke(EXTERNAL_DB_BRIDGE, {
            body: { table: 'product_images', operation: 'update', id: newPrimaryExt.id, data: { is_primary: true, display_order: 0 } },
          });
        }
        queryClient.invalidateQueries({ queryKey: [EXTERNAL_IMAGES_QUERY_KEY, productId] });
      } catch (err) {
        logger.warn('Erro ao persistir imagem principal:', err);
      }
    }
    toast.success('Imagem principal definida');
  }, [images, onChange, productId, externalImages, extImageMap, queryClient]);

  const persistDisplayOrder = useCallback(async (reorderedUrls: string[]) => {
    if (!productId) return;
    const updates: Array<{ id: string; display_order: number }> = [];
    reorderedUrls.forEach((url, index) => { const ext = extImageMap.get(url); if (ext?.id) updates.push({ id: ext.id, display_order: index }); });
    if (updates.length === 0) return;
    try {
      await Promise.all(updates.map(({ id, display_order: displayOrder }) => supabase.functions.invoke(EXTERNAL_DB_BRIDGE, { body: { table: 'product_images', operation: 'update', id, data: { display_order: displayOrder } } })));
      queryClient.invalidateQueries({ queryKey: [EXTERNAL_IMAGES_QUERY_KEY, productId] });
      toast.success('Ordem salva automaticamente');
    } catch (err) { logger.warn('Erro ao persistir ordem:', err); toast.error('Erro ao salvar nova ordem'); }
  }, [productId, extImageMap, queryClient]);

  const handleDragStart = (index: number) => setDragIndex(index);
  const handleDragOver = (e: DragEvent, index: number) => { e.preventDefault(); setDragOverIndex(index); };
  const handleDrop = (e: DragEvent, dropIndex: number) => {
    e.preventDefault();
    if (dragIndex === null || dragIndex === dropIndex) { setDragIndex(null); setDragOverIndex(null); return; }
    const newImages = [...images];
    const [moved] = newImages.splice(dragIndex, 1);
    if (!moved) return;
    newImages.splice(dropIndex, 0, moved);
    onChange(newImages);
    setDragIndex(null);
    setDragOverIndex(null);
    persistDisplayOrder(newImages);
  };
  const handleDragEnd = () => { setDragIndex(null); setDragOverIndex(null); };

  const toggleSelect = useCallback((url: string) => {
    setSelectedUrls(prev => { const next = new Set(prev); if (next.has(url)) next.delete(url); else next.add(url); return next; });
  }, []);
  const selectAll = useCallback(() => setSelectedUrls(new Set(filteredImages)), [filteredImages]);
  const clearSelection = useCallback(() => { setSelectedUrls(new Set()); setBulkMode(false); }, []);

  const createMissingExternalRecords = useCallback(async (urls: string[], resolveData: (url: string) => { image_type: string; supplier_code: string | null; variant_id: string | null }): Promise<number> => {
    if (!productId || urls.length === 0) return 0;
    const results = await Promise.all(urls.map((url) => {
      const d = resolveData(url);
      return supabase.functions.invoke(EXTERNAL_DB_BRIDGE, { body: { table: 'product_images', operation: 'insert', data: { product_id: productId, url_cdn: url, url_original: url, image_type: d.image_type, is_primary: Math.max(images.indexOf(url), 0) === 0, is_og_image: false, display_order: Math.max(images.indexOf(url), 0), is_active: true, supplier_code: d.supplier_code, variant_id: d.variant_id, alt_text: null } } });
    }));
    return results.filter(({ data, error }) => !error && data?.success).length;
  }, [images, productId]);

  const bulkUpdateType = useCallback(async (newType: string) => {
    if (selectedUrls.size === 0 || !productId) { if (!productId) toast.error('Salve o produto antes de classificar imagens em lote'); return; }
    setIsBulkUpdating(true);
    try {
      const selectedList = Array.from(selectedUrls);
      const updates = selectedList.map(url => extImageMap.get(url)).filter((ext): ext is ExternalImage => !!ext?.id);
      const missingUrls = selectedList.filter(url => !extImageMap.get(url)?.id);
      await Promise.all(updates.map(ext => supabase.functions.invoke(EXTERNAL_DB_BRIDGE, { body: { table: 'product_images', operation: 'update', id: ext.id, data: { image_type: newType } } })));
      const insertedCount = await createMissingExternalRecords(missingUrls, () => ({ image_type: newType, supplier_code: null, variant_id: null }));
      queryClient.invalidateQueries({ queryKey: [EXTERNAL_IMAGES_QUERY_KEY, productId] });
      const affectedCount = updates.length + insertedCount;
      const label = IMAGE_TYPES.find(t => t.value === newType)?.label || newType;
      if (affectedCount === 0) toast.warning('Nenhuma imagem elegível para classificação em lote');
      else toast.success(`${affectedCount} imagem(ns) classificada(s) como "${label}"`);
      clearSelection();
    } catch { toast.error('Erro ao atualizar tipo em lote'); } finally { setIsBulkUpdating(false); }
  }, [selectedUrls, productId, extImageMap, createMissingExternalRecords, queryClient, clearSelection]);

  const bulkUpdateVariant = useCallback(async (variantCode: string) => {
    if (selectedUrls.size === 0 || !productId) { if (!productId) toast.error('Salve o produto antes de vincular variações em lote'); return; }
    setIsBulkUpdating(true);
    try {
      const variant = variantCode !== 'none' ? variantMap.get(variantCode) : null;
      const selectedList = Array.from(selectedUrls);
      const updates = selectedList.map(url => extImageMap.get(url)).filter((ext): ext is ExternalImage => !!ext?.id);
      const missingUrls = selectedList.filter(url => !extImageMap.get(url)?.id);
      await Promise.all(updates.map(ext => supabase.functions.invoke(EXTERNAL_DB_BRIDGE, { body: { table: 'product_images', operation: 'update', id: ext.id, data: { supplier_code: variant?.supplier_code || null, variant_id: variant?.id || null } } })));
      const insertedCount = await createMissingExternalRecords(missingUrls, (url) => ({ image_type: images.indexOf(url) === 0 ? 'main' : 'gallery', supplier_code: variant?.supplier_code || null, variant_id: variant?.id || null }));
      queryClient.invalidateQueries({ queryKey: [EXTERNAL_IMAGES_QUERY_KEY, productId] });
      const affectedCount = updates.length + insertedCount;
      const label = variant ? (variant.color_name || variant.name) : 'Geral (sem cor)';
      if (affectedCount === 0) toast.warning('Nenhuma imagem elegível para vínculo em lote');
      else toast.success(`${affectedCount} imagem(ns) vinculada(s) a "${label}"`);
      clearSelection();
    } catch { toast.error('Erro ao atualizar variação em lote'); } finally { setIsBulkUpdating(false); }
  }, [selectedUrls, productId, extImageMap, variantMap, images, createMissingExternalRecords, queryClient, clearSelection]);

  const bulkDelete = useCallback(async () => {
    if (selectedUrls.size === 0) return;
    setIsBulkUpdating(true);
    try {
      const toRemove = Array.from(selectedUrls);
      await Promise.all(toRemove.map(url => removeStorageFileByUrl(url)));
      const extUpdates = toRemove.map(url => extImageMap.get(url)).filter((ext): ext is ExternalImage => !!ext?.id);
      await Promise.all(extUpdates.map(ext => supabase.functions.invoke(EXTERNAL_DB_BRIDGE, { body: { table: 'product_images', operation: 'update', id: ext.id, data: { is_active: false } } })));
      onChange(images.filter(url => !selectedUrls.has(url)));
      if (productId) queryClient.invalidateQueries({ queryKey: [EXTERNAL_IMAGES_QUERY_KEY, productId] });
      toast.success(`${toRemove.length} imagem(ns) removida(s)`);
      clearSelection();
    } catch { toast.error('Erro ao remover imagens em lote'); } finally { setIsBulkUpdating(false); }
  }, [selectedUrls, extImageMap, images, onChange, productId, queryClient, removeStorageFileByUrl, clearSelection]);

  const handleDropZone = useCallback(async (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOverZone(false);
    await processUploadBatch(Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/')));
  }, [processUploadBatch]);

  const handleDropZoneDragOver = useCallback((e: DragEvent) => {
    e.preventDefault();
    setIsDragOverZone(true);
  }, []);

  const handleDropZoneDragLeave = useCallback((e: DragEvent) => {
    e.preventDefault();
    setIsDragOverZone(false);
  }, []);

  // Bulk update alt_text with template
  const bulkUpdateAltText = useCallback(async (template: string) => {
    if (selectedUrls.size === 0 || !productId) return;
    setIsBulkUpdating(true);
    try {
      const selectedList = Array.from(selectedUrls);
      const updates = selectedList.map(url => extImageMap.get(url)).filter((ext): ext is ExternalImage => !!ext?.id);
      await Promise.all(updates.map((ext, i) => {
        const altText = buildAltText(ext, i, template, variantMap);
        return supabase.functions.invoke(EXTERNAL_DB_BRIDGE, ({
          body: { table: 'product_images', operation: 'update', id: ext.id, data: { alt_text: altText.trim() || null } },
        }));
      }));
      queryClient.invalidateQueries({ queryKey: [EXTERNAL_IMAGES_QUERY_KEY, productId] });
      toast.success(`Alt text atualizado em ${updates.length} imagem(ns)`);
      clearSelection();
    } catch { toast.error('Erro ao atualizar alt text em lote'); } finally { setIsBulkUpdating(false); }
  }, [selectedUrls, productId, extImageMap, variantMap, queryClient, clearSelection]);

  return {
    // State
    isUploading, uploadCount, uploadProgress, dragIndex, dragOverIndex, previewUrl, editingIndex,
    filterMode, typeFilter, uploadVariant, uploadImageType, fileInputRef,
    selectedUrls, bulkMode, isBulkUpdating, isLoadingExt, isDragOverZone,
    deleteConfirm, setDeleteConfirm,
    // Data
    externalImages, variants, extImageMap, stats, variantMap, variantImageCounts, filteredImages, activeTypes,
    // Setters
    setPreviewUrl, setEditingIndex, setFilterMode, setTypeFilter,
    setUploadVariant, setUploadImageType, setBulkMode, setSelectedUrls,
    // Handlers
    updateExternalImageMeta, handleFilesChange, handleRemove, handleSetPrimary,
    handleDragStart, handleDragOver, handleDrop, handleDragEnd,
    handleDropZone, handleDropZoneDragOver, handleDropZoneDragLeave,
    toggleSelect, selectAll, clearSelection,
    bulkUpdateType, bulkUpdateVariant, bulkDelete, bulkUpdateAltText,
  };
}
