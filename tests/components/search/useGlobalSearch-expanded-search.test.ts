import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SearchIntent } from '@/components/search/useGlobalSearch';

type Row = Record<string, unknown>;

const fixtures: Record<string, Row[]> = {
  quotes: [{ id: 'q1', quote_number: 'ORC-2026-1', client_name: 'ACME', status: 'aberto' }],
  sicoob_orders: [{ id: 'o1', order_number: 'PED-77', status: 'em_producao' }],
  collections: [{ id: 'col1', name: 'Coleção Verão', description: 'Linha praia', is_public: true }],
  custom_kits: [{ id: 'k1', name: 'Kit Onboarding', status: 'rascunho' }],
  generated_mockups: [{ id: 'm1', product_name: 'Caneca personalizada', created_at: '2026-12-01' }],
  art_file_attachments: [{ id: 'a1', original_name: 'caneca-arte.pdf', quote_id: 'q1', status: 'aprovada' }],
  follow_up_reminders: [{ id: 'r1', title: 'Retornar caneca', quote_id: 'q1', is_completed: false }],
  cart_templates: [{ id: 't1', name: 'Caneca corporativa', description: 'Kit de fim de ano' }],
  product_categories: [{ id: 'cat1', name: 'Caneca', slug: 'caneca' }],
  product_components: [{ id: 'cp1', component_name: 'Caneca vidro', product_id: 'p1' }],
  component_media: [{ id: 'md1', title: 'Caneca foto', product_id: 'p1' }],
  magic_up_campaigns: [{ id: 'mu1', title: 'Caneca dia das mães', client_name: 'ACME', status: 'ativa' }],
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
    eq: (column: string, value: unknown) => {
      filters.push('eq:' + column + ':' + String(value));
      return api;
    },
    is: (column: string, value: unknown) => {
      filters.push('is:' + column + ':' + String(value));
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
      [
        'art_file_attachments',
        'cart_templates',
        'collections',
        'component_media',
        'custom_kits',
        'follow_up_reminders',
        'generated_mockups',
        'magic_up_campaigns',
        'product_categories',
        'product_components',
        'quotes',
        'sicoob_orders',
      ].sort(),
    );
    expect(catalogTypes(results)).toEqual(
      [
        'art_file',
        'cart_template',
        'category',
        'collection',
        'component',
        'kit',
        'magic_up',
        'media',
        'mockup',
        'order',
        'quote',
        'reminder',
      ].sort(),
    );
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
    // Arte e lembrete apontam para o orçamento que os originou.
    expect(hrefs.art_file).toBe('/orcamentos/q1');
    expect(hrefs.reminder).toBe('/orcamentos/q1');
    expect(hrefs.cart_template).toBe('/carrinhos');
    expect(hrefs.category).toBe('/produtos?search=Caneca');
    expect(hrefs.component).toBe('/produto/p1');
    expect(hrefs.media).toBe('/produto/p1');
    expect(hrefs.magic_up).toBe('/magic-up');
  });

  it('descarta categoria inativa ou excluída na própria consulta', async () => {
    const { executeCategorySearch } = await import('@/components/search/useGlobalSearch');
    await executeCategorySearch(intent());

    const filters = touched.find((entry) => entry.table === 'product_categories')?.filters;
    expect(filters).toContain('eq:is_active:true');
    expect(filters).toContain('is:deleted_at:null');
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

    expect(catalogTypes(results)).not.toContain('order');
    expect(catalogTypes(results)).toContain('quote');
    expect(catalogTypes(results)).toHaveLength(11);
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