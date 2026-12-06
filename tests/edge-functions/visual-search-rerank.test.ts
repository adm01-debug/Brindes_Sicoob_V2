import { describe, expect, it, vi } from 'vitest';
import {
  ranquearCandidatos,
  type CandidatoCatalogo,
} from '../../supabase/functions/visual-search/rerank';

function candidato(id: string, nome: string): CandidatoCatalogo {
  return {
    id,
    name: nome,
    description: `descricao de ${nome}`,
    tags: ['brinde'],
    category_name: 'Escritorio',
    price: 10,
    relevance: 0.5,
  };
}

describe('busca visual — re-rank dos candidatos do catálogo', () => {
  it('chama search_products_semantic com _query/_products/_limit e ordena pelo score', async () => {
    const rpc = vi.fn(async () => ({
      data: [
        { product_id: 'p2', score: 0.91, matched_field: 'name' },
        { product_id: 'p1', score: 0.42, matched_field: 'description' },
      ],
      error: null,
    }));

    const resultado = await ranquearCandidatos(
      { rpc },
      'caneta metal azul',
      [candidato('p1', 'Caneta plastica'), candidato('p2', 'Caneta metal')],
      20,
    );

    expect(rpc).toHaveBeenCalledTimes(1);
    const [nome, argumentos] = rpc.mock.calls[0] as [string, Record<string, unknown>];
    expect(nome).toBe('search_products_semantic');
    expect(Object.keys(argumentos).sort()).toEqual(['_limit', '_products', '_query']);
    expect(argumentos._query).toBe('caneta metal azul');
    expect(argumentos._limit).toBe(20);
    expect(argumentos._products).toEqual([
      { id: 'p1', name: 'Caneta plastica', description: 'descricao de Caneta plastica', tags: ['brinde'], category: 'Escritorio' },
      { id: 'p2', name: 'Caneta metal', description: 'descricao de Caneta metal', tags: ['brinde'], category: 'Escritorio' },
    ]);

    expect(resultado.map((p) => p.id)).toEqual(['p2', 'p1']);
    expect(resultado.map((p) => p.relevance)).toEqual([0.91, 0.42]);
    expect(resultado[0].price).toBe(10);
  });

  it('devolve os candidatos do catálogo quando o RPC falha, sem lançar erro', async () => {
    const rpc = vi.fn(async () => ({ data: null, error: { message: 'function does not exist' } }));

    const resultado = await ranquearCandidatos(
      { rpc },
      'mochila',
      [candidato('p1', 'Mochila'), candidato('p2', 'Mochila executiva')],
      1,
    );

    expect(resultado.map((p) => p.id)).toEqual(['p1']);
    expect(resultado[0].relevance).toBe(0.5);
  });

  it('cai para a ordem do catálogo quando o re-rank não casa nenhum produto', async () => {
    const rpc = vi.fn(async () => ({ data: [], error: null }));

    const resultado = await ranquearCandidatos({ rpc }, 'agenda', [candidato('p9', 'Agenda')], 20);

    expect(resultado.map((p) => p.id)).toEqual(['p9']);
  });

  it('não chama o RPC quando o catálogo não devolveu candidatos', async () => {
    const rpc = vi.fn(async () => ({ data: [], error: null }));

    const resultado = await ranquearCandidatos({ rpc }, 'qualquer', [], 20);

    expect(resultado).toEqual([]);
    expect(rpc).not.toHaveBeenCalled();
  });
});
