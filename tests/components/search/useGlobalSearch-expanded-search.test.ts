import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SearchIntent } from '@/components/search/useGlobalSearch';

type Row = Record<string, unknown>;

const fixtures: Record<string, Row[]> = {
  quotes: [{ id: 'q1', quote_number: 'ORC-2026-1', client_name: 'ACME', status: 'aberto' }],
  sicoob_orders: [{ id: 'o1', order_number: 'PED-77', status: 'em_producao' }],
  collections: [{ id: 'col1', name: 'Coleção Verão', description: 'Linha praia', is_public: true }],
  custom_kits: [{ id: 'k1', name: 'Kit Onboarding', status: 'rascunho' }],
  generated_mockups: [{ id: 'm1', product_name: 'Caneca personalizada', created_at: '2026-12-01' }],
};

const failTables = new Set<string>();
const touched: { table: string; filters: string[] }[] = [];

function tableBuilder(table: string) {
  const filters: string[] = [];
  const api = {
    select: () => api,
    or: (value: string) => {
      filters.push('or:' + value);
      return api;
    },
    ilike: (column: string, value: string) => {
      filters.push('ilike:' + column + ':' + value);
      return api;
    },
    order: () => api,
    limit: async () => {
      touched.push({ table, filters });
      if (failTables.has(table)) return { data: null, error: { message: 'boom' } };
      return { data: fixtures[table] ?? [], error: null };
    },
  };
  return api;
}

const invoke = vi.fn();
const fetchPromobrindProducts = vi.fn(async () => [
  { id: 'p1', name: 'Caneca porcelana', sku: 'SKU-1', category_name: 'Casa' },
]);
const fetchQuoteDirectoryCompanies = vi.fn(async () => [
  { id: 'c1', nome_fantasia: 'ACME', razao_social: 'ACME LTDA', ramo_atividade: 'Metalurgia' },
]);

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (table: string) => tableBuilder(table), functions: { invoke } },
}));
vi.mock('@/lib/external-db', () => ({ fetchPromobrindProducts }));
vi.mock('@/lib/crm-db', () => ({ fetchQuoteDirectoryCompanies }));

function intent(overrides: Partial<SearchIntent> = {}): SearchIntent {
  return {
    type: 'mixed',
    filters: {},
    keywords: [],
    originalQuery: 'caneca',
    ...overrides,
  };
}

function tablesTouched(): string[] {
  return touched.map((entry) => entry.table);
}

/** Só as categorias novas do FE-040: produto e cliente já existiam. */
function catalogTypes(results: { type: string }[]): string[] {
  return results
    .map((result) => result.type)
    .filter((type) => !['product', 'client'].includes(type))
    .sort();
}

describe('useGlobalSearch — busca expandida (FE-040)', () => {
  beforeEach(async () => {
    touched.length = 0;
    failTables.clear();
    fetchPromobrindProducts.mockClear();
    fetchQuoteDirectoryCompanies.mockClear();
    invoke.mockReset();
    await import('@/components/search/useGlobalSearch');
  });

  it('consulta orçamento, pedido, coleção, kit e mockup na busca mista', async () => {
    const { searchByIntent } = await import('@/components/search/useGlobalSearch');
    const results = await searchByIntent(intent(), 'caneca');

    expect(tablesTouched().sort()).toEqual(
      ['collections', 'custom_kits', 'generated_mockups', 'quotes', 'sicoob_orders'].sort(),
    );
    expect(catalogTypes(results)).toEqual(['collection', 'kit', 'mockup', 'order', 'quote']);
  });

  it('mantém as rotas de destino de cada categoria', async () => {
    const { searchByIntent } = await import('@/components/search/useGlobalSearch');
    const hrefs = Object.fromEntries(
      (await searchByIntent(intent(), 'caneca')).map((r) => [r.type, r.href]),
    );

    expect(hrefs.quote).toBe('/orcamentos/q1');
    expect(hrefs.order).toBe('/sicoob/pedidos/o1');
    expect(hrefs.collection).toBe('/colecoes/col1');
    expect(hrefs.kit).toBe('/meus-kits');
    expect(hrefs.mockup).toBe('/mockups/historico');
  });

  it('não busca grupos fora da intenção', async () => {
    const { searchByIntent } = await import('@/components/search/useGlobalSearch');
    const results = await searchByIntent(intent({ type: 'quote' }), 'caneca');

    expect(tablesTouched()).toEqual(['quotes']);
    expect(results).toHaveLength(1);
    expect(results[0].type).toBe('quote');
    expect(fetchPromobrindProducts).not.toHaveBeenCalled();
    expect(fetchQuoteDirectoryCompanies).not.toHaveBeenCalled();
  });

  it('uma tabela com erro não derruba as outras categorias', async () => {
    failTables.add('sicoob_orders');
    const { searchByIntent } = await import('@/components/search/useGlobalSearch');
    const results = await searchByIntent(intent(), 'caneca');

    expect(catalogTypes(results)).toEqual(['collection', 'kit', 'mockup', 'quote']);
  });

  it('neutraliza curinga e caractere que fecha o filtro .or()', async () => {
    const { executeQuoteSearch } = await import('@/components/search/useGlobalSearch');
    await executeQuoteSearch(intent({ originalQuery: 'caneca, (azul)%*' }));

    const quotes = touched.find((entry) => entry.table === 'quotes');
    expect(quotes?.filters).toEqual(['or:quote_number.ilike.%caneca azul%,client_name.ilike.%caneca azul%']);
  });

  it('termo com menos de dois caracteres não vai ao banco', async () => {
    const { searchByIntent } = await import('@/components/search/useGlobalSearch');
    const results = await searchByIntent(intent({ type: 'quote', originalQuery: 'a' }), 'a');

    expect(tablesTouched()).toEqual([]);
    expect(results).toEqual([]);
  });
});