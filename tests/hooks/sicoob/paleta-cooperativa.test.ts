import { describe, expect, it } from 'vitest';
import {
  assertItensNaPaleta,
  corDoItemNaPaleta,
  corDentroDaPaleta,
  filtrarCoresDaPaleta,
  paletaPorSistema,
} from '@/lib/paleta-cooperativa';
import { mapQuoteSearchProduct } from '@/hooks/quote/useQuoteProductSearch';
import { resolveQuoteUrlPrefill, type QuotePrefillProduct } from '@/hooks/quote/quote-url-prefill';

const produtoNormal = [
  { name: 'Verde', hex: '#008000', group: 'Verde' },
  { name: 'Prata', hex: '#C0C0C0', group: 'Cinza' },
  { name: 'Vermelho', hex: '#FF0000', group: 'Vermelho' },
];

describe('E408 — paleta aprovada por sistema de cooperativa', () => {
  it('Normal: produto com verde, neutra e vermelho lista só verde e a neutra no Sicoob', () => {
    expect(filtrarCoresDaPaleta(produtoNormal, 'sicoob').map((c) => c.name)).toEqual(['Verde', 'Prata']);
  });

  it('Outro sistema: no Cresol entram neutras + laranja e o verde não aparece', () => {
    const cores = [
      { name: 'Verde', group: 'Verde' },
      { name: 'Laranja', group: 'Laranja' },
      { name: 'Transparente', group: 'Transparente' },
      { name: 'Vermelho', group: 'Vermelho' },
    ];
    expect(filtrarCoresDaPaleta(cores, 'cresol').map((c) => c.name)).toEqual(['Laranja', 'Transparente']);
    expect(paletaPorSistema('cresol').principal).toBe('laranja');
    expect(paletaPorSistema('sicredi').principal).toBe('verde');
    expect(paletaPorSistema('unimed').principal).toBe('verde');
  });

  it('Limite: vermelho com clipe prata não aparece', () => {
    expect(filtrarCoresDaPaleta([{ name: 'Vermelho com clipe prata', group: 'Vermelho' }], 'sicoob')).toEqual([]);
    const resultado = corDoItemNaPaleta('Vermelho com clipe prata', '#FF0000', null, 'sicoob');
    expect(resultado.permitida).toBe(false);
  });

  it('Limite: verde com secundária neutra aparece', () => {
    expect(filtrarCoresDaPaleta([{ name: 'Verde com alça prata', group: 'Verde' }], 'sicoob')).toHaveLength(1);
    expect(corDoItemNaPaleta('Verde com alça prata', '#008000', null, 'sicoob').permitida).toBe(true);
  });

  it('Vazio: produto sem cor aprovada devolve lista vazia sem quebrar', () => {
    expect(filtrarCoresDaPaleta([{ name: 'Vermelho', group: 'Vermelho' }, { name: 'Azul', group: 'Azul' }], 'sicoob')).toEqual([]);
    expect(filtrarCoresDaPaleta(null, 'sicoob')).toEqual([]);
  });

  it('Cor sem grupo no cadastro: o nome decide, e cor desconhecida não passa', () => {
    expect(filtrarCoresDaPaleta([{ name: 'Verde', hex: '#008000' }], 'sicoob').map((c) => c.name)).toEqual(['Verde']);
    expect(filtrarCoresDaPaleta([{ name: 'Vermelho', hex: '#FF0000' }], 'sicoob')).toEqual([]);
    expect(filtrarCoresDaPaleta([{ name: 'Vermelho com clipe prata' }], 'sicoob')).toEqual([]);
    expect(filtrarCoresDaPaleta([{ name: 'Verde com clipe vermelho' }], 'sicoob')).toEqual([]);
    expect(filtrarCoresDaPaleta([{ name: 'Prata', hex: '#C0C0C0' }], 'sicoob').map((c) => c.name)).toEqual(['Prata']);
  });

  it('Vazio: cor sem classificação nunca é aprovada em silêncio', () => {
    expect(corDentroDaPaleta({ name: 'Cor Especial', hex: '#123456' }, 'sicoob')).toBe(false);
    expect(corDentroDaPaleta({ name: '', hex: '' }, 'sicoob')).toBe(false);
    expect(filtrarCoresDaPaleta([{ name: 'Mistério', group: 'Mistério' }, { name: 'Verde', group: 'Verde' }], 'sicoob').map((c) => c.name)).toEqual(['Verde']);
  });

  it('Burla: cor proibida enviada direto ao orçamento é recusada na gravação', () => {
    expect(() => assertItensNaPaleta([{ color_name: 'Vermelho', color_hex: '#FF0000' }], 'sicoob')).toThrow(/não permitida/i);
    expect(() => assertItensNaPaleta([{ color_name: 'Verde', color_hex: '#008000' }], 'sicoob')).not.toThrow();
    expect(() => assertItensNaPaleta([{ color_name: 'Vermelho', color_hex: '#FF0000' }], 'cresol')).toThrow(/não permitida/i);
    expect(() => assertItensNaPaleta([{ color_name: 'Laranja', color_hex: '#EF941B' }], 'cresol')).not.toThrow();
  });

  it('Repetido: mesma cor em duas variações não duplica a opção', () => {
    const cores = [
      { name: 'Verde', hex: '#008000', group: 'Verde' },
      { name: 'verde ', hex: '#008000', group: 'Verde' },
      { name: 'Prata', hex: '#C0C0C0', group: 'Cinza' },
    ];
    expect(filtrarCoresDaPaleta(cores, 'sicoob').map((c) => c.name)).toEqual(['Verde', 'Prata']);
  });

  it('Dois ao mesmo tempo: a mesma lista dá o mesmo resultado e não muta a entrada', () => {
    const entrada = [...produtoNormal];
    const a = filtrarCoresDaPaleta(entrada, 'sicoob');
    const b = filtrarCoresDaPaleta(entrada, 'sicoob');
    expect(a.map((c) => c.name)).toEqual(b.map((c) => c.name));
    expect(entrada).toHaveLength(3);
  });

  it('Orçamento (busca): bolinhas de cor filtradas pela paleta', () => {
    const produto = mapQuoteSearchProduct({
      id: 'p-1',
      name: 'Caneca',
      sku: 'CAN-1',
      sale_price: 10,
      colors: [
        { name: 'Verde', hex: '#008000' },
        { name: 'Vermelho', hex: '#FF0000' },
        { name: 'Dourado', hex: '#FFD700' },
      ],
    } as never);
    expect(produto.colors?.map((c) => c.name)).toEqual(['Verde', 'Dourado']);
  });

  it('Orçamento (link): cor proibida vinda da URL é descartada; verde com neutra passa', async () => {
    const base: QuotePrefillProduct = {
      id: 'p-1',
      name: 'Caneca',
      sku: 'CAN-1',
      price: 10,
      minQuantity: 1,
      colors: produtoNormal.map((c) => ({ ...c })),
    };
    const fetchProduct = async () => base;
    const proibido = await resolveQuoteUrlPrefill(
      new URLSearchParams('product_id=p-1&color_name=Vermelho&color_hex=%23FF0000'),
      fetchProduct,
    );
    expect(proibido.items[0]?.color_name).toBeUndefined();
    const neutro = await resolveQuoteUrlPrefill(
      new URLSearchParams('product_id=p-1&color_name=Verde%20com%20alça%20prata'),
      fetchProduct,
    );
    expect(neutro.items[0]?.color_name).toBe('Verde com alça prata');
  });
});
