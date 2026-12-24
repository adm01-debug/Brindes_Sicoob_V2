/**
 * Base local de produtos: mapeamento da linha importada, upsert em lotes por SKU e
 * contagem do que o banco confirmou (decisão do dono, 24/12/2026).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const db = vi.hoisted(() => ({
  upsert: vi.fn(),
  select: vi.fn(),
  responses: [] as Array<{ data: Array<{ sku: string }> | null; error: { message: string } | null }>,
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(() => ({
      upsert: (rows: unknown, opts: unknown) => {
        db.upsert(rows, opts);
        return { select: () => Promise.resolve(db.responses.shift() ?? { data: [], error: null }) };
      },
    })),
  },
}));

import { LOCAL_PRODUCTS_CHUNK, toLocalProductRow, upsertLocalProducts } from '@/lib/local-products';
import type { ProductFormData } from '@/hooks/useProductRegistration';

const base: ProductFormData = {
  name: '  Caneca  ',
  sku: ' CAN-1 ',
  price: 12.5,
  supplier_id: 'sup-1',
  category_id: 'cat-1',
  colors: ['Azul'],
  materials: ['Cerâmica'],
  images: [
    { url: 'https://x/1.jpg', image_type: 'main' },
    { url: 'https://x/2.jpg', is_primary: true, image_type: 'main' },
  ],
} as ProductFormData;

beforeEach(() => {
  db.upsert.mockReset();
  db.responses = [];
});

describe('toLocalProductRow', () => {
  it('limpa sku e nome e usa os nomes de coluna do catálogo', () => {
    const row = toLocalProductRow(base);
    expect(row).toMatchObject({ sku: 'CAN-1', name: 'Caneca', sale_price: 12.5, supplier_id: 'sup-1', category_id: 'cat-1' });
    expect(row.images).toEqual(['https://x/1.jpg', 'https://x/2.jpg']);
    expect(row.primary_image_url).toBe('https://x/2.jpg');
  });

  it('aplica os padrões de estoque e quantidade mínima', () => {
    const row = toLocalProductRow(base);
    expect(row.stock_quantity).toBe(0);
    expect(row.min_quantity).toBe(1);
    expect(row.cost_price).toBeNull();
  });
});

describe('upsertLocalProducts', () => {
  const linha = (sku: string) => toLocalProductRow({ ...base, sku });

  it('faz upsert por sku e conta só o que o banco devolveu', async () => {
    db.responses.push({ data: [{ sku: 'A' }], error: null });
    const result = await upsertLocalProducts([linha('A'), linha('B')]);
    expect(db.upsert).toHaveBeenCalledWith(expect.any(Array), { onConflict: 'sku' });
    expect([...result.saved]).toEqual(['A']);
    expect(result.failed.get('B')).toBe('O banco não confirmou a gravação');
  });

  it('remove sku repetido antes de enviar (o último vence)', async () => {
    db.responses.push({ data: [{ sku: 'A' }], error: null });
    await upsertLocalProducts([linha('A'), { ...linha('A'), name: 'Nova' }]);
    const enviado = db.upsert.mock.calls[0]?.[0] as Array<{ name: string }>;
    expect(enviado).toHaveLength(1);
    expect(enviado[0]?.name).toBe('Nova');
  });

  it('divide em lotes e marca o lote inteiro como falho quando o banco recusa', async () => {
    const linhas = Array.from({ length: LOCAL_PRODUCTS_CHUNK + 1 }, (_, i) => linha(`S${i}`));
    db.responses.push({ data: null, error: { message: 'new row violates row-level security policy' } });
    db.responses.push({ data: [{ sku: `S${LOCAL_PRODUCTS_CHUNK}` }], error: null });
    const result = await upsertLocalProducts(linhas);
    expect(db.upsert).toHaveBeenCalledTimes(2);
    expect(result.saved.size).toBe(1);
    expect(result.failed.size).toBe(LOCAL_PRODUCTS_CHUNK);
    expect(result.failed.get('S0')).toContain('row-level security');
  });
});
