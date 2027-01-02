// Hook para buscar dados do simulador do banco externo Promobrind
import { useQuery } from '@tanstack/react-query';
import Fuse from 'fuse.js';
import { supabase } from '@/integrations/supabase/client';
import { logger } from "@/lib/logger";
import { resolveProductImageRecords } from '@/lib/external-db/product-record-images';
import { createProductFuseOptions, dedupeById, rankProductSearchResults } from '@/utils/product-search';

const PRODUCT_IMAGE_SELECT = 'product_id, url_cdn, image_type, is_primary, display_order';
const PRODUCT_IMAGES_WARNING = 'Não foi possível buscar imagens da tabela product_images:';

// ============================================
// TIPOS
// ============================================

// Schema validado do banco Promobrind (atualizado 04/02/2026)
// NOTA: As imagens agora vêm da tabela product_images, não dos campos legados
export interface ExternalProduct {
  id: string;
  name: string;
  sku: string;
  sale_price: number | null;
  image_url: string | null;      // Preenchido via product_images
  images: string[] | null;       // Preenchido via product_images
  primary_image_url: string | null; // Preenchido via product_images
  category_id: string | null;
  main_category_id: string | null;
  supplier_reference: string | null;
  description: string | null;
  brand: string | null;
  is_active: boolean;
  active: boolean;
  stock_quantity: number | null;
}

export interface ExternalPrintArea {
  id: string;
  product_id: string;
  component_name: string;
  component_code: string;
  location_name: string;
  location_code: string;
  area_name: string;
  area_code: string;
  supplier_technique_code: string;
  max_width: number | null;
  max_height: number | null;
  max_colors: number | null;
  area_cm2: number | null;
  is_curved: boolean;
  is_primary: boolean;
  is_active: boolean;
  display_order: number;
  serv_code: string | null;
  setup_cost?: number | null;
  production_days?: number | null;
  customization_price_table_id?: string | null;
  /** Custo de setup da tecnica (`custo_setup`/`setup_price` em tabela_preco_gravacao_oficial). */
  setupCost: number | null;
  productionDays: number | null;
}

export interface GroupedPrintArea {
  componentName: string;
  componentCode: string;
  locations: {
    locationName: string;
    locationCode: string;
    techniques: {
      id: string;
      areaName: string;
      techniqueCode: string;
      maxWidth: number | null;
      maxHeight: number | null;
      maxColors: number | null;
      areaCm2: number | null;
      isCurved: boolean;
      isPrimary: boolean;
      servCode: string | null;
      setupCost: number | null;
      productionDays: number | null;
    }[];
  }[];
}

// Tipo para imagem de produto
interface ProductImageRecord {
  product_id: string;
  url_cdn: string;
  image_type: string;
  is_primary: boolean;
  display_order: number;
}

// ============================================
// FUNÇÕES AUXILIARES
// ============================================

async function invokeExternalDb<T>(
  table: string,
  operation: 'select',
  options?: {
    filters?: Record<string, unknown>;
    select?: string;
    orderBy?: { column: string; ascending?: boolean };
    limit?: number;
  }
): Promise<{ records: T[]; count: number }> {
  const { data, error } = await supabase.functions.invoke('external-db-bridge', {
    body: {
      table,
      operation,
      ...options,
    },
  });

  if (error) throw new Error(error.message);
  if (!data.success) throw new Error(data.error || 'Erro desconhecido');
  
  return data.data as { records: T[]; count: number };
}

// ============================================
// HOOKS
// ============================================

// Select fields que existem no schema Promobrind (campos legados mantidos para fallback)
const PRODUCT_SELECT = 'id, name, sku, sale_price, primary_image_url, category_id, main_category_id, supplier_reference, description, brand, is_active, stock_quantity';

/**
 * Busca produtos do banco externo Promobrind com imagens da nova tabela product_images
 */
export function useExternalProductSearch(searchQuery: string) {
  return useQuery<ExternalProduct[]>({
    queryKey: ['external-products-search', searchQuery],
    queryFn: async () => {
      const normalizedSearch = searchQuery.trim();
      if (!normalizedSearch || normalizedSearch.length < 2) return [];

      const [prefixResult, broadResult] = await Promise.all([
        invokeExternalDb<ExternalProduct>('products', 'select', {
          filters: {
            _name_prefix: normalizedSearch,
            is_active: true,
          },
          select: PRODUCT_SELECT,
          limit: 200,
          orderBy: { column: 'name', ascending: true },
        }),
        invokeExternalDb<ExternalProduct>('products', 'select', {
          filters: {
            _search: normalizedSearch,
            is_active: true,
          },
          select: PRODUCT_SELECT,
          limit: 500,
          orderBy: { column: 'name', ascending: true },
        }),
      ]);

      const mergedProducts = dedupeById([...prefixResult.records, ...broadResult.records]);
      const fuse = new Fuse(mergedProducts, createProductFuseOptions<ExternalProduct>());
      const products = rankProductSearchResults(mergedProducts, normalizedSearch, fuse);
      
      // Buscar imagens da nova tabela product_images para enriquecer os produtos
      if (products.length > 0) {
        const productIds = products.map(p => p.id);
        
        try {
          const imagesResult = await invokeExternalDb<ProductImageRecord>('product_images', 'select', {
            filters: { product_id: productIds, is_active: true },
            select: PRODUCT_IMAGE_SELECT,
            orderBy: { column: 'display_order', ascending: true },
            limit: Math.max(productIds.length * 8, 100),
          });
          
          // Agrupar imagens por product_id
          const imagesByProduct = new Map<string, ProductImageRecord[]>();
          const productIdSet = new Set(productIds);
          
          imagesResult.records.forEach(img => {
            if (!productIdSet.has(img.product_id)) return;
            
            const productImages = imagesByProduct.get(img.product_id) ?? [];
            productImages.push(img);
            imagesByProduct.set(img.product_id, productImages);
          });
          
          // Enriquecer produtos com imagens
          products.forEach(product => {
            const productImages = imagesByProduct.get(product.id);
            if (productImages && productImages.length > 0) {
              productImages.sort((a, b) => a.display_order - b.display_order);
              
              const primaryImage = productImages.find(img => img.is_primary) || productImages[0];
              if (primaryImage) {
                product.primary_image_url = primaryImage.url_cdn;
                product.image_url = primaryImage.url_cdn;
              }
              
              product.images = productImages.map(img => img.url_cdn);
            }
          });
        } catch (err) {
          logger.warn(PRODUCT_IMAGES_WARNING, err);
        }
      }

      return resolveProductImageRecords(products);
    },
    enabled: searchQuery.trim().length >= 2,
    staleTime: 30000, // 30 segundos
  });
}

/**
 * Busca um produto específico pelo ID com imagens da nova tabela product_images
 */
export function useExternalProduct(productId: string | null) {
  return useQuery({
    queryKey: ['external-product', productId],
    queryFn: async () => {
      if (!productId) return null;
      
      const result = await invokeExternalDb<ExternalProduct>('products', 'select', {
        filters: { id: productId },
        select: PRODUCT_SELECT,
        limit: 1,
      });

      const product = result.records[0] || null;
      
      // Buscar imagens da nova tabela product_images
      if (product) {
        try {
          const imagesResult = await invokeExternalDb<ProductImageRecord>('product_images', 'select', {
            filters: { product_id: productId, is_active: true },
            select: PRODUCT_IMAGE_SELECT,
            orderBy: { column: 'display_order', ascending: true },
            limit: 100,
          });
          
          if (imagesResult.records.length > 0) {
            const sortedImages = imagesResult.records.sort((a, b) => a.display_order - b.display_order);
            
            const primaryImage = sortedImages.find(img => img.is_primary) || sortedImages[0];
            if (primaryImage) {
              product.primary_image_url = primaryImage.url_cdn;
              product.image_url = primaryImage.url_cdn;
            }
            
            product.images = sortedImages.map(img => img.url_cdn);
          }
        } catch (err) {
          logger.warn(PRODUCT_IMAGES_WARNING, err);
        }
      }
      
      return product;
    },
    enabled: !!productId,
    staleTime: 60000, // 1 minuto
  });
}

/**
 * Menor prazo de cada tabela de preço. O catálogo guarda o prazo por faixa de
 * quantidade (`prazo_dias`), não na técnica. Falha aqui só esconde o prazo.
 */
async function fetchShortestLeadTimes(areas: ExternalPrintArea[]): Promise<Map<string, number>> {
  const prazos = new Map<string, number>();
  const ids = [...new Set(areas.flatMap((area) => area.customization_price_table_id ?? []))];
  if (ids.length === 0) return prazos;
  try {
    const { records } = await invokeExternalDb<{ tabela_preco_gravacao_id: string; prazo_dias: number | null }>(
      'tabela_preco_gravacao_oficial_faixa', 'select',
      { filters: { tabela_preco_gravacao_id: ids }, select: 'tabela_preco_gravacao_id,prazo_dias', limit: 1000 },
    );
    for (const { tabela_preco_gravacao_id: id, prazo_dias: dias } of records) {
      if (dias) prazos.set(id, Math.min(dias, prazos.get(id) ?? dias));
    }
  } catch (err) {
    logger.warn('Não foi possível buscar o prazo das técnicas:', err);
  }
  return prazos;
}

async function withLeadTimes(areas: ExternalPrintArea[]): Promise<ExternalPrintArea[]> {
  const prazos = await fetchShortestLeadTimes(areas);
  return areas.map((area) => ({
    ...area,
    production_days: area.production_days ?? prazos.get(area.customization_price_table_id ?? '') ?? null,
  }));
}

/**
 * Busca áreas de gravação de um produto do banco externo
 * Agrupa por componente > local > técnica
 */
export function useExternalPrintAreas(productId: string | null) {
  return useQuery({
    queryKey: ['external-print-areas', productId],
    queryFn: async () => {
      if (!productId) return [];
      
      // Buscar áreas da tabela print_area_techniques (SSOT)
      const { fetchPrintAreasFromProduct } = await import('@/lib/fetch-print-areas');
      const fetchedAreas = await fetchPrintAreasFromProduct(productId);
      const result = { records: await withLeadTimes(fetchedAreas as unknown as ExternalPrintArea[]) };

      // Agrupar por componente > local > técnica
      const grouped: Record<string, GroupedPrintArea> = {};

      for (const area of result.records) {
        const compKey = area.component_code || 'default';
        
        if (!grouped[compKey]) {
          grouped[compKey] = {
            componentName: area.component_name || 'Produto',
            componentCode: area.component_code || 'default',
            locations: [],
          };
        }

        const comp = grouped[compKey];
        let location = comp.locations.find(l => l.locationCode === area.location_code);

        if (!location) {
          location = {
            locationName: area.location_name,
            locationCode: area.location_code,
            techniques: [],
          };
          comp.locations.push(location);
        }

        location.techniques.push({
          id: area.id,
          areaName: area.area_name,
          techniqueCode: area.supplier_technique_code,
          maxWidth: area.max_width,
          maxHeight: area.max_height,
          maxColors: area.max_colors,
          areaCm2: area.area_cm2,
          isCurved: area.is_curved,
          isPrimary: area.is_primary,
          servCode: area.serv_code,
          setupCost: area.setup_cost ?? null,
          productionDays: area.production_days ?? null,
        });
      }

      return Object.values(grouped);
    },
    enabled: !!productId,
    staleTime: 60000, // 1 minuto
  });
}

/**
 * Busca todos os produtos do banco externo (lista completa) com imagens da nova tabela
 */
export function useExternalProductsList(options?: {
  limit?: number;
  onlyWithPrintAreas?: boolean;
}) {
  return useQuery({
    queryKey: ['external-products-list', options],
    queryFn: async () => {
      const result = await invokeExternalDb<ExternalProduct>('products', 'select', {
        filters: { 
          is_active: true,
        },
        select: 'id, name, sku, sale_price, images, primary_image_url, supplier_reference, brand',
        limit: options?.limit || 100,
        orderBy: { column: 'name', ascending: true },
      });

      const products = result.records;
      
      // Buscar imagens da nova tabela product_images
      if (products.length > 0) {
        const productIds = products.map(p => p.id);
        
        try {
          const imagesResult = await invokeExternalDb<ProductImageRecord>('product_images', 'select', {
            filters: { is_active: true },
            select: PRODUCT_IMAGE_SELECT,
            orderBy: { column: 'display_order', ascending: true },
            limit: 2000,
          });
          
          // Agrupar imagens por product_id
          const imagesByProduct = new Map<string, ProductImageRecord[]>();
          const productIdSet = new Set(productIds);
          
          imagesResult.records.forEach(img => {
            if (!productIdSet.has(img.product_id)) return;
            
            const productImages = imagesByProduct.get(img.product_id) ?? [];
            productImages.push(img);
            imagesByProduct.set(img.product_id, productImages);
          });
          
          // Enriquecer produtos com imagens
          products.forEach(product => {
            const productImages = imagesByProduct.get(product.id);
            if (productImages && productImages.length > 0) {
              productImages.sort((a, b) => a.display_order - b.display_order);
              
              const primaryImage = productImages.find(img => img.is_primary) || productImages[0];
              if (primaryImage) {
                product.primary_image_url = primaryImage.url_cdn;
                product.image_url = primaryImage.url_cdn;
              }
              
              product.images = productImages.map(img => img.url_cdn);
            }
          });
        } catch (err) {
          logger.warn(PRODUCT_IMAGES_WARNING, err);
        }
      }

      return resolveProductImageRecords(products);
    },
    staleTime: 60000, // 1 minuto
  });
}
