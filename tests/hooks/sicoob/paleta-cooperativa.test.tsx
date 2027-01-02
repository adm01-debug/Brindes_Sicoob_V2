/**
 * E408 — vitrine e orçamento só oferecem cores da paleta aprovada,
 * classificadas pelo cadastro de cores do Gifts.
 */
import { createElement, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const catalogo = vi.hoisted(() => ({
  invokeExternalDb: vi.fn(),
  invokeBatchBridge: vi.fn(),
  fetchPromobrindProducts: vi.fn(),
}));
const rpc = vi.hoisted(() => vi.fn());

vi.mock('@/lib/external-db/bridge', async (original) => ({
  ...(await original<object>()),
  invokeExternalDb: catalogo.invokeExternalDb,
  invokeBatchBridge: catalogo.invokeBatchBridge,
}));
vi.mock('@/lib/external-db', async (original) => ({
  ...(await original<object>()),
  invokeExternalDb: catalogo.invokeExternalDb,
  fetchPromobrindProducts: catalogo.fetchPromobrindProducts,
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: vi.fn() } }));

import { fetchCatalogPage } from '@/hooks/useProductsLightweight';
import * as cadastro from '@/lib/external-db/color-cadastro';
import { fetchPromobrindProducts as lerProdutosDeVerdade } from '@/lib/external-db/products';
import { mapQuoteSearchProduct } from '@/hooks/quote/useQuoteProductSearch';
import { resolveQuoteUrlPrefill } from '@/hooks/quote/quote-url-prefill';
import { useExternalVariantStock } from '@/hooks/useExternalVariantStock';
import { variantesComCorAprovada } from '@/lib/external-db/color-cadastro';
import { fetchPromobrindProductById } from '@/lib/external-db/products-detail';
import { corNaPaleta, filtrarCoresDaPaleta } from '@/lib/paleta-cooperativa';
import { QuoteService } from '@/services/QuoteService';
import { assertCoresAprovadas } from '@/services/quotePaleta';
import { mapPromobrindToProduct } from '@/utils/product-mapper';

const cor = (name: string, groupSlug?: string, variationSlug?: string) => ({
  name,
  hex: '#000000',
  groupSlug,
  variationSlug,
});
const CORES = [
  cor('Verde Bandeira', 'verde'),
  cor('Prata Cromado', 'prata'),
  cor('Vermelho', 'vermelho'),
];
const produto = (colors: unknown[]) =>
  ({ id: 'p1', name: 'Caneta', sku: 'C1', sale_price: 2, colors }) as never;
const nomes = (cores: ReadonlyArray<unknown>) => cores.map((c) => (c as { name: string }).name);
const item = (color_name?: string) => ({ product_id: 'p1', color_name }) as never;

const GRUPOS = ['verde', 'prata', 'vermelho'].map((slug) => ({ id: `g-${slug}`, slug }));
const VARIACOES = GRUPOS.map(({ id, slug }) => ({ id: `v-${slug}`, slug, group_id: id }));
const VARIANTES = [
  { id: '1', color_id: 'v-verde', color_name: 'Verde' },
  { id: '2', color_id: 'v-vermelho', color_name: 'Vermelho' },
  { id: '3', color_id: null, color_name: 'Sem cadastro' },
  { id: '4', color_id: null, color_name: null, size_code: 'G' },
];

function responder(cadastroFalha = false) {
  catalogo.invokeExternalDb.mockImplementation(async ({ table }: { table: string }) => {
    if (cadastroFalha && table.startsWith('color_')) throw new Error('fora do ar');
    const records: Record<string, unknown[]> = {
      color_groups: GRUPOS,
      color_variations: VARIACOES,
      product_variants: VARIANTES,
      products: [{ id: 'p1', name: 'Caneta', sku: 'C1', is_active: true }],
    };
    return { records: records[table] ?? [] };
  });
  catalogo.invokeBatchBridge.mockResolvedValue([]);
}

const seletorDeVariacoes = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderHook(() => useExternalVariantStock('p1'), {
    wrapper: ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children),
  });
};

beforeEach(() => {
  vi.clearAllMocks();
  cadastro.limparProdutosForaDaPaleta?.();
  responder();
  catalogo.fetchPromobrindProducts.mockResolvedValue([produto(CORES)]);
});

describe('regra da paleta', () => {
  it.each([
    ['Vermelho com clipe prata', 'vermelho', false],
    ['Vermelho com clipe prata', 'prata', false],
    ['Verde com clipe prata', 'verde', true],
    ['Verde/Prata', 'prata', true],
    ['Verde com branco', 'verde', true],
    ['PRETO/CROMADO SATINADO', 'preto', true],
    ['Preta', 'preto', true],
    ['Branca', 'branco', true],
    ['Cinza', 'cinza', true],
    ['Preta e Vermelha', 'preto', false],
    ['Branca/Amarela', 'branco', false],
    ['Preto-Azul', 'preto', false],
    ['Preto e Lilás', 'preto', false],
    ['Xadrez', 'preto', false],
    ['Estampada', 'verde', false],
    ['Sortido', 'branco', false],
    ['Transparente', 'transparente', true],
    ['Dourado Champanhe', 'dourado', true],
    ['Kraft', 'natural', true],
    ['Amarelo Ouro', 'amarelo', false],
    ['Branco', 'branco', true],
    ['Preto', 'preto', true],
    ['Colorido', 'colorido', false],
    ['Verde', undefined, false],
  ])('%s (grupo %s) → %s', (nome, groupSlug, aprovada) => {
    expect(corNaPaleta(nome, { groupSlug })).toBe(aprovada);
  });

  it('variação Natural do grupo Bege é neutra', () => {
    expect(corNaPaleta('Natural', { groupSlug: 'bege', variationSlug: 'natural' })).toBe(true);
  });

  it('Cresol usa neutras + laranja, sem verde', () => {
    const cores = [cor('Verde', 'verde'), cor('Laranja', 'laranja'), cor('Prata', 'prata')];
    expect(nomes(filtrarCoresDaPaleta(cores, 'cresol'))).toEqual(['Laranja', 'Prata']);
  });

  it('não duplica opção repetida', () => {
    expect(filtrarCoresDaPaleta([CORES[0], CORES[0]])).toHaveLength(1);
  });
});

describe('vitrine e orçamento', () => {
  it('o mesmo produto lista as mesmas cores nas duas telas', () => {
    const vitrine = mapPromobrindToProduct(produto(CORES));
    const orcamento = mapQuoteSearchProduct(produto(CORES));

    expect(nomes(vitrine.colors)).toEqual(['Verde Bandeira', 'Prata Cromado']);
    expect(vitrine.variations?.map((v) => v.color.name)).toEqual(nomes(vitrine.colors));
    expect(nomes(orcamento.colors ?? [])).toEqual(nomes(vitrine.colors));
  });

  it('produto sem cor aprovada fica sem cores, sem quebrar', () => {
    expect(mapPromobrindToProduct(produto([CORES[2]])).colors).toEqual([]);
  });

  it('ficha do produto recebe a classificação do cadastro', async () => {
    const ficha = await fetchPromobrindProductById('p1');

    expect(nomes(mapPromobrindToProduct(ficha!).colors)).toEqual(['Verde']);
  });

  it('seletor de variações mostra só aprovadas e mantém variação só de tamanho', async () => {
    const { result } = seletorDeVariacoes();

    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data?.map((v) => v.id)).toEqual(['1', '4']);
  });

  it('kit e simulador de preço recebem só variações de cor aprovada', async () => {
    const aprovadas = await variantesComCorAprovada(VARIANTES);

    expect(aprovadas.map((v) => v.id)).toEqual(['1']);
  });

  it('falha ao ler o cadastro vira erro no seletor, sem liberar cor nem afirmar nada', async () => {
    responder(true);
    const { result } = seletorDeVariacoes();

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect(result.current.semCorAprovada).toBe(false);
  });

  it('falha ao ler o cadastro vira erro na ficha', async () => {
    responder(true);

    await expect(fetchPromobrindProductById('p1')).rejects.toThrow('conferir as cores');
  });

  it('falha no enriquecimento em lote vira erro, não produto sem cor', async () => {
    catalogo.invokeBatchBridge.mockImplementation(async (consultas: { table: string }[]) =>
      consultas.map(({ table }) => ({
        success: !table.startsWith('color_'),
        data: { records: [] },
      })),
    );

    await expect(lerProdutosDeVerdade({ limit: 1 })).rejects.toThrow('conferir as cores');
  });

  it('ficha de produto só com cor proibida sai marcada como fora da paleta', async () => {
    catalogo.invokeExternalDb.mockImplementation(async ({ table }: { table: string }) => {
      const records: Record<string, unknown[]> = {
        color_groups: GRUPOS,
        color_variations: VARIACOES,
        product_variants: [VARIANTES[1]],
        products: [{ id: 'p1', name: 'Caneta', sku: 'C1', is_active: true }],
      };
      return { records: records[table] ?? [] };
    });
    const ficha = await fetchPromobrindProductById('p1');

    expect(mapPromobrindToProduct(ficha!).foraDaPaleta).toBe(true);
  });

  it('link com cor proibida cria o item sem a cor', async () => {
    const vitrine = mapPromobrindToProduct(produto(CORES));
    const { items } = await resolveQuoteUrlPrefill(
      new URLSearchParams('product_id=p1&color_name=Vermelho'),
      async () => vitrine,
    );

    expect(items[0].color_name).toBeUndefined();
  });
});

type Consulta = {
  table: string;
  limit: number;
  offset?: number;
  countMode?: string;
  filters?: { id?: string[] };
};

/** 1.000 produtos: a cada cinco, um só vermelho; p1 não tem cor cadastrada. */
function catalogoGrande() {
  const produtos = Array.from({ length: 1000 }, (_, i) => ({
    id: `p${i}`,
    name: `Produto ${i}`,
    sku: `S${i}`,
    is_active: true,
  }));
  const variantes = produtos
    .filter((_, i) => i !== 1)
    .map(({ id }, i) => {
      const slug = Number(id.slice(1)) % 5 === 0 ? 'vermelho' : 'verde';
      return { id: `x${i}`, product_id: id, color_id: `v-${slug}`, color_name: slug };
    });
  const pagina = (consulta: Consulta) => {
    const tabelas: Record<string, { id: string }[]> = {
      color_groups: GRUPOS,
      color_variations: VARIACOES,
      product_variants: variantes,
      products: produtos,
    };
    const todos = (tabelas[consulta.table] ?? []).filter(
      (linha) => !consulta.filters?.id || consulta.filters.id.includes(linha.id),
    );
    const inicio = consulta.offset ?? 0;
    return {
      records: todos.slice(inicio, inicio + consulta.limit),
      count: consulta.countMode === 'exact' ? todos.length : null,
    };
  };
  catalogo.invokeExternalDb.mockImplementation(async (consulta: Consulta) => pagina(consulta));
  catalogo.invokeBatchBridge.mockImplementation(async (consultas: Consulta[]) =>
    consultas.map((consulta) => ({ success: true, data: pagina(consulta) })),
  );
}

describe('produto sem cor aprovada some da vitrine e da busca', () => {
  beforeEach(catalogoGrande);

  it('página cheia depois do filtro, contagem certa e rolagem até o fim sem repetir', async () => {
    const primeira = await fetchCatalogPage(0);
    expect(primeira.products).toHaveLength(200);
    expect(primeira.totalEstimate).toBe(800);

    const vistos = primeira.products.map((p) => p.id);
    let proximo = primeira.nextOffset;
    while (proximo !== null) {
      const pagina = await fetchCatalogPage(proximo);
      vistos.push(...pagina.products.map((p) => p.id));
      proximo = pagina.nextOffset;
    }
    expect(vistos).toHaveLength(800);
    expect(new Set(vistos).size).toBe(800);
    expect(vistos).not.toContain('p0');
  });

  it('produto sem nenhuma cor cadastrada continua aparecendo', async () => {
    const itens = await cadastro.somenteNaPaleta([{ id: 'p0' }, { id: 'p1' }, { id: 'p2' }]);

    expect(itens.map((p) => p.id)).toEqual(['p1', 'p2']);
  });

  it('falha de leitura é erro, nunca vitrine vazia, e tentar de novo funciona', async () => {
    catalogo.invokeExternalDb.mockRejectedValue(new Error('fora do ar'));
    await expect(fetchCatalogPage(0)).rejects.toThrow('conferir as cores');

    catalogoGrande();
    await expect(fetchCatalogPage(0)).resolves.toMatchObject({ totalEstimate: 800 });
  });
});

describe('gravação do orçamento', () => {
  it('aceita cor aprovada e item sem cor', async () => {
    await expect(assertCoresAprovadas([item('Verde Bandeira'), item()])).resolves.toBeUndefined();
  });

  it('recusa item novo de produto que tem cor e nenhuma aprovada', async () => {
    catalogo.fetchPromobrindProducts.mockResolvedValue([produto([CORES[2]])]);

    await expect(assertCoresAprovadas([item()])).rejects.toThrow('Fora da paleta aprovada');
    await expect(assertCoresAprovadas([item()], [item()])).resolves.toBeUndefined();
  });

  it('recusa cor proibida', async () => {
    await expect(assertCoresAprovadas([item('Vermelho')])).rejects.toThrow(
      'Fora da paleta aprovada: Vermelho',
    );
  });

  it('preserva a cor já gravada no orçamento', async () => {
    await expect(
      assertCoresAprovadas([item('Vermelho')], [item('Vermelho')]),
    ).resolves.toBeUndefined();
  });

  it('falha de leitura dá mensagem clara e não libera', async () => {
    catalogo.fetchPromobrindProducts.mockRejectedValue(new Error('fora do ar'));

    await expect(assertCoresAprovadas([item('Verde Bandeira')])).rejects.toThrow(
      'Não foi possível conferir a paleta',
    );
  });

  it('QuoteService.create recusa antes de salvar', async () => {
    rpc.mockResolvedValue({ data: null, error: null });

    await expect(
      QuoteService.create({
        quote: {},
        items: [item('Vermelho')],
        userId: 'u1',
        orgId: null,
        idempotencyKey: 'k1',
      }),
    ).rejects.toThrow('Fora da paleta aprovada');
    expect(rpc.mock.calls.map(([nome]) => nome)).toEqual(['get_quote_save_idempotent_replay']);
  });

  it('QuoteService.update recusa cor proibida nova', async () => {
    const getById = vi.spyOn(QuoteService, 'getById').mockResolvedValue({ items: [] } as never);

    await expect(
      QuoteService.update({
        quoteId: 'q1',
        quote: {},
        items: [item('Vermelho')],
        userId: 'u1',
        expectedRowVersion: 1,
      }),
    ).rejects.toThrow('Fora da paleta aprovada');
    expect(rpc).not.toHaveBeenCalled();
    getById.mockRestore();
  });
});
