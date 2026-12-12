import { describe, expect, it } from 'vitest';

import { readCatalogUrlAliases } from '@/lib/catalog-url-aliases';

describe('readCatalogUrlAliases', () => {
  it('aceita q como busca quando o produtor do link nao usa search', () => {
    expect(readCatalogUrlAliases(new URLSearchParams('q=caneta azul')).search).toBe('caneta azul');
  });

  it('prefere search quando os dois nomes vem no link', () => {
    expect(readCatalogUrlAliases(new URLSearchParams('search=agenda&q=caneta')).search).toBe(
      'agenda',
    );
  });

  it('traduz categoria, category e categories para a mesma lista', () => {
    const aliases = readCatalogUrlAliases(
      new URLSearchParams('categoria=10&category=20&categories=10,30'),
    );
    expect(aliases.categories).toEqual(['10', '30', '20']);
  });

  it('traduz fornecedor para a lista de fornecedores', () => {
    expect(readCatalogUrlAliases(new URLSearchParams('fornecedor=forn-1')).suppliers).toEqual([
      'forn-1',
    ]);
  });

  it('converte sort em ordenacao conhecida e descarta valor invalido', () => {
    expect(readCatalogUrlAliases(new URLSearchParams('sort=price-asc')).sortBy).toBe('price-asc');
    expect(readCatalogUrlAliases(new URLSearchParams('sort=inventado')).sortBy).toBeNull();
  });

  it('converte view, viewMode e modo para o modo de visualizacao conhecido', () => {
    expect(readCatalogUrlAliases(new URLSearchParams('view=list')).viewMode).toBe('list');
    expect(readCatalogUrlAliases(new URLSearchParams('viewMode=tabela')).viewMode).toBe('table');
    expect(readCatalogUrlAliases(new URLSearchParams('modo=grade')).viewMode).toBe('grid');
    expect(readCatalogUrlAliases(new URLSearchParams('view=carrossel')).viewMode).toBeNull();
  });

  it('devolve vazio quando o link nao traz parametro', () => {
    expect(readCatalogUrlAliases(new URLSearchParams())).toEqual({
      search: '',
      categories: [],
      suppliers: [],
      sortBy: null,
      viewMode: null,
    });
  });
});
