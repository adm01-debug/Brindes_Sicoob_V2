import { describe, it, expect, vi } from 'vitest';
import {
  auditCatalog,
  accumulateQuality,
  emptySnapshot,
  hasCatalogCategory,
  hasCatalogImage,
  hasCatalogDescription,
  healthPercentage,
  normalizeSku,
  type CatalogAuditProduct,
  type FetchCatalogPage,
} from '@/lib/external-db/catalog-quality';

function page(products: CatalogAuditProduct[], count: number | null = null) {
  return { products, count };
}

describe('catálogo: detecção de campos ausentes', () => {
  it('considera foto em qualquer das três fontes', () => {
    expect(hasCatalogImage({ primary_image_url: 'a.jpg' })).toBe(true);
    expect(hasCatalogImage({ image_url: 'a.jpg' })).toBe(true);
    expect(hasCatalogImage({ images: ['a.jpg'] })).toBe(true);
    expect(hasCatalogImage({ images: ['   '] })).toBe(false);
    expect(hasCatalogImage({})).toBe(false);
  });

  it('aceita categoria principal ou principal secundária', () => {
    expect(hasCatalogCategory({ category_id: 'c1' })).toBe(true);
    expect(hasCatalogCategory({ main_category_id: 'c2' })).toBe(true);
    expect(hasCatalogCategory({ category_id: '  ' })).toBe(false);
  });

  it('aceita descrição longa ou curta', () => {
    expect(hasCatalogDescription({ description: 'texto' })).toBe(true);
    expect(hasCatalogDescription({ short_description: 'texto' })).toBe(true);
    expect(hasCatalogDescription({ description: '' })).toBe(false);
  });

  it('normaliza SKU para comparar duplicata', () => {
    expect(normalizeSku(' abc-1 ')).toBe('ABC-1');
    expect(normalizeSku('')).toBeNull();
    expect(normalizeSku(null)).toBeNull();
  });
});

describe('catálogo: acumulação de contagens', () => {
  it('conta problemas reais e duplicatas ignorando caixa', () => {
    const state = accumulateQuality(
      { snapshot: emptySnapshot(), seenSkus: new Set<string>() },
      [
        { sku: 'A1', primary_image_url: 'x.jpg', category_id: 'c', description: 'd' },
        { sku: 'a1', category_id: 'c', description: 'd' },
        { sku: 'B2' },
      ],
      10,
    );

    expect(state.snapshot.scanned).toBe(3);
    expect(state.snapshot.missingImages).toBe(2);
    expect(state.snapshot.missingCategories).toBe(1);
    expect(state.snapshot.missingDescription).toBe(1);
    expect(state.snapshot.duplicatedSkus).toBe(1);
    expect(state.snapshot.catalogSize).toBe(10);
  });

  it('não apaga o total quando a página seguinte não informa count', () => {
    let state = { snapshot: emptySnapshot(), seenSkus: new Set<string>() };
    state = accumulateQuality(state, [{ sku: 'A' }], 42);
    state = accumulateQuality(state, [{ sku: 'B' }], null);
    expect(state.snapshot.catalogSize).toBe(42);
    expect(state.snapshot.scanned).toBe(2);
  });

  it('ignora produtos sem SKU no cálculo de duplicata', () => {
    const state = accumulateQuality(
      { snapshot: emptySnapshot(), seenSkus: new Set<string>() },
      [{}, {}, {}],
      null,
    );
    expect(state.snapshot.duplicatedSkus).toBe(0);
  });
});

describe('catálogo: varredura paginada', () => {
  it('percorre todas as páginas e soma as contagens', async () => {
    const fetchPage = vi
      .fn<Parameters<FetchCatalogPage>, ReturnType<FetchCatalogPage>>()
      .mockResolvedValueOnce(page([{ sku: 'A' }, { sku: 'B' }], 4))
      .mockResolvedValueOnce(page([{ sku: 'C' }, { sku: 'D' }], null));

    const snapshot = await auditCatalog(fetchPage, { pageSize: 2 });

    expect(fetchPage).toHaveBeenCalledTimes(2);
    expect(fetchPage.mock.calls[0][0]).toEqual({ limit: 2, offset: 0, returnCount: true });
    expect(fetchPage.mock.calls[1][0]).toEqual({ limit: 2, offset: 2, returnCount: false });
    expect(snapshot.scanned).toBe(4);
    expect(snapshot.catalogSize).toBe(4);
    expect(snapshot.partial).toBe(false);
  });

  it('para quando uma página volta vazia', async () => {
    const fetchPage = vi
      .fn<Parameters<FetchCatalogPage>, ReturnType<FetchCatalogPage>>()
      .mockResolvedValueOnce(page([{ sku: 'A' }, { sku: 'B' }], 999))
      .mockResolvedValueOnce(page([], 999));

    const snapshot = await auditCatalog(fetchPage, { pageSize: 2 });

    expect(fetchPage).toHaveBeenCalledTimes(2);
    expect(snapshot.scanned).toBe(2);
  });

  it('respeita o teto de páginas e marca resultado parcial', async () => {
    const fetchPage = vi
      .fn<Parameters<FetchCatalogPage>, ReturnType<FetchCatalogPage>>()
      .mockResolvedValue(page([{ sku: 'A' }, { sku: 'B' }], 1000));

    const snapshot = await auditCatalog(fetchPage, { pageSize: 2, maxPages: 3 });

    expect(fetchPage).toHaveBeenCalledTimes(3);
    expect(snapshot.scanned).toBe(6);
    expect(snapshot.partial).toBe(true);
  });

  it('não marca parcial quando a varredura cobre o total informado', async () => {
    const fetchPage = vi
      .fn<Parameters<FetchCatalogPage>, ReturnType<FetchCatalogPage>>()
      .mockResolvedValue(page([{ sku: 'A' }, { sku: 'B' }], 2));

    const snapshot = await auditCatalog(fetchPage, { pageSize: 2 });

    expect(snapshot.scanned).toBe(2);
    expect(snapshot.partial).toBe(false);
  });
});

describe('catálogo: percentual de saúde', () => {
  it('devolve 100 para catálogo vazio em vez de dividir por zero', () => {
    expect(healthPercentage(0, 0)).toBe(100);
  });

  it('arredonda o percentual de produtos saudáveis', () => {
    expect(healthPercentage(25, 100)).toBe(75);
    expect(healthPercentage(1, 3)).toBe(67);
  });
});