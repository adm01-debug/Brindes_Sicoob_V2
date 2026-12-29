/**
 * Base local de produtos: mapeamento da linha importada, upsert em lotes por SKU e
 * contagem do que o banco confirmou (decisão do dono, 24/12/2026).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const db = vi.hoisted(() => ({
  upsert: vi.fn(),
  select: vi.fn(),
  in: vi.fn(),
  responses: [] as Array<{ data: Array<{ sku: string }> | null; error: { message: string } | null }>,
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(() => ({
      upsert: (rows: unknown, opts: unknown) => {
        db.upsert(rows, opts);
        return { select: () => Promise.resolve(db.responses.shift() ?? { data: [], error: null }) };
      },
      select: () => ({ in: (coluna: string, skus: string[]) => db.in(coluna, skus) }),
    })),
  },
}));

import {
  LOCAL_PRODUCTS_CHUNK, LOCAL_PRODUCTS_LOOKUP_CHUNK, listExistingLocalSkus,
  toLocalProductRow, traduzirErroLocal, upsertLocalProducts,
} from '@/lib/local-products';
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
  db.in.mockReset();
  db.responses = [];
});

describe('toLocalProductRow', () => {
  it('limpa sku e nome e usa os nomes de coluna do catálogo', () => {
    const row = toLocalProductRow(base);
    expect(row).toMatchObject({ sku: 'CAN-1', name: 'Caneca', sale_price: 12.5, supplier_id: 'sup-1', category_id: 'cat-1' });
    expect(row.images).toEqual(['https://x/1.jpg', 'https://x/2.jpg']);
    expect(row.primary_image_url).toBe('https://x/2.jpg');
  });

  it('grava os nomes de fornecedor e categoria quando informados', () => {
    const row = toLocalProductRow(base, { supplier_name: 'Fornecedor ABC', category_name: 'Canecas' });
    expect(row).toMatchObject({ supplier_name: 'Fornecedor ABC', category_name: 'Canecas' });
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

  it('lote recusado tenta linha a linha e aponta só a linha com problema', async () => {
    db.responses.push({ data: null, error: { message: 'new row violates check constraint "local_products_sale_price_check"' } });
    db.responses.push({ data: [{ sku: 'A' }], error: null });
    db.responses.push({ data: null, error: { message: 'new row violates check constraint "local_products_sale_price_check"' } });
    const result = await upsertLocalProducts([linha('A'), linha('B')]);
    expect(db.upsert).toHaveBeenCalledTimes(3);
    expect([...result.saved]).toEqual(['A']);
    expect(result.failed.get('B')).toContain('Valor fora do permitido');
  });

  it('divide em lotes de LOCAL_PRODUCTS_CHUNK e informa o progresso', async () => {
    const linhas = Array.from({ length: LOCAL_PRODUCTS_CHUNK + 1 }, (_, i) => linha(`S${i}`));
    db.responses.push({ data: linhas.slice(0, LOCAL_PRODUCTS_CHUNK).map((l) => ({ sku: l.sku })), error: null });
    db.responses.push({ data: [{ sku: `S${LOCAL_PRODUCTS_CHUNK}` }], error: null });
    const progresso = vi.fn();
    const result = await upsertLocalProducts(linhas, progresso);
    expect(db.upsert).toHaveBeenCalledTimes(2);
    expect(result.saved.size).toBe(LOCAL_PRODUCTS_CHUNK + 1);
    expect(progresso).toHaveBeenLastCalledWith(LOCAL_PRODUCTS_CHUNK + 1, LOCAL_PRODUCTS_CHUNK + 1);
  });
});

describe('traduzirErroLocal', () => {
  it('traduz as recusas do Postgres para o relatório', () => {
    expect(traduzirErroLocal('new row violates row-level security policy for table "local_products"')).toContain('Sem permissão');
    expect(traduzirErroLocal('null value in column "stock_quantity"')).toContain('Campo obrigatório');
    expect(traduzirErroLocal("Could not find the table 'public.local_products'")).toContain('ainda não foi criada');
  });
});

const consultas: string[][] = [];
function responder(resposta: Array<{ data: Array<{ sku: string }> | null; error: { message: string } | null }>) {
  consultas.length = 0;
  db.in.mockImplementation((_coluna: string, skus: string[]) => {
    consultas.push(skus);
    return Promise.resolve(resposta.shift() ?? { data: [], error: null });
  });
}

describe('listExistingLocalSkus', () => {

  it('devolve só os SKUs que o banco confirmou, sem repetir e sem vazio', async () => {
    responder([{ data: [{ sku: 'CAN-1' }], error: null }]);
    const existentes = await listExistingLocalSkus([' CAN-1 ', 'CAN-2', 'CAN-1', '']);
    expect([...existentes]).toEqual(['CAN-1']);
    expect(consultas[0]).toEqual(['CAN-1', 'CAN-2']);
  });

  it('consulta em lotes e traduz o erro do banco', async () => {
    consultas.length = 0;
    const muitos = Array.from({ length: LOCAL_PRODUCTS_LOOKUP_CHUNK + 5 }, (_, i) => `SKU-${i}`);
    responder([
      { data: muitos.slice(0, LOCAL_PRODUCTS_LOOKUP_CHUNK).map((sku) => ({ sku })), error: null },
      { data: [], error: { message: 'row-level security' } },
    ]);
    await expect(listExistingLocalSkus(muitos)).rejects.toThrow(/Sem permissão/);
    expect(consultas).toHaveLength(2);
  });
});
