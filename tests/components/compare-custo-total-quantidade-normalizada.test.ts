/**
 * PLB-04 — o "Custo total" do comparador tem de comparar a MESMA quantidade.
 *
 * A linha calculava `preco * minQuantity DO PROPRIO produto`, com
 * "menor e melhor". Num confronto entre um produto de minimo 50 e um de minimo
 * 500, isso premia automaticamente quem tem o menor minimo, nao quem entrega
 * mais barato — o comprador le "custo total menor" e escolhe errado.
 *
 * A quantidade comparavel e a menor que TODOS conseguem atender: o maior dos
 * minimos. A outra metade da ficha (prazo inventado) ja foi corrigida antes,
 * ver o comentario PLB-04 em src/components/compare/CompareTableView.tsx.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  custoTotalNormalizado,
  quantidadeNormalizada,
  rotuloCustoTotal,
} from '@/components/compare/CompareTableView';

const CAMINHO = 'src/components/compare/CompareTableView.tsx';

describe('quantidadeNormalizada', () => {
  it('usa o maior minimo, que e a menor quantidade que todos atendem', () => {
    expect(quantidadeNormalizada([{ minQuantity: 50 }, { minQuantity: 500 }])).toBe(500);
    expect(quantidadeNormalizada([{ minQuantity: 500 }, { minQuantity: 50 }])).toBe(500);
  });

  it('ignora minimo ausente, zero ou invalido em vez de zerar a conta', () => {
    expect(quantidadeNormalizada([{ minQuantity: 0 }, { minQuantity: 120 }])).toBe(120);
    expect(quantidadeNormalizada([{ minQuantity: null }, { minQuantity: 120 }])).toBe(120);
    expect(quantidadeNormalizada([{ minQuantity: Number.NaN }, { minQuantity: 120 }])).toBe(120);
  });

  it('cai em 1 quando nenhum produto tem minimo utilizavel', () => {
    expect(quantidadeNormalizada([])).toBe(1);
    expect(quantidadeNormalizada([{ minQuantity: null }, { minQuantity: 0 }])).toBe(1);
  });
});

describe('custoTotalNormalizado', () => {
  it('cobra a mesma quantidade de todos, entao quem e mais barato por unidade vence', () => {
    const qtd = quantidadeNormalizada([{ minQuantity: 50 }, { minQuantity: 500 }]);
    const barato = custoTotalNormalizado(2, qtd);
    const caro = custoTotalNormalizado(3, qtd);
    expect(qtd).toBe(500);
    expect(barato).toBe(1000);
    expect(caro).toBe(1500);
    expect(barato).toBeLessThan(caro);
  });

  it('o produto de minimo menor nao vence mais so por ter minimo menor', () => {
    // Antes: 3,00 x 50 = 150 "ganhava" de 2,00 x 500 = 1000, apesar de ser 50% mais caro.
    const qtd = quantidadeNormalizada([{ minQuantity: 50 }, { minQuantity: 500 }]);
    expect(custoTotalNormalizado(3, qtd)).toBeGreaterThan(custoTotalNormalizado(2, qtd));
  });

  it('preco ausente ou invalido vira zero em vez de NaN na tabela', () => {
    expect(custoTotalNormalizado(null, 500)).toBe(0);
    expect(custoTotalNormalizado(undefined, 500)).toBe(0);
    expect(custoTotalNormalizado('abc', 500)).toBe(0);
    expect(custoTotalNormalizado(-5, 500)).toBe(0);
  });
});

describe('rotuloCustoTotal', () => {
  it('diz na tela qual quantidade esta sendo cobrada', () => {
    expect(rotuloCustoTotal(500)).toBe('Custo total (500 un.)');
    expect(rotuloCustoTotal(1500)).toContain('1.500 un.');
  });
});

describe('a linha da tabela usa os helpers, nao o minimo de cada produto', () => {
  // Guarda de fiacao: a aritmetica acima so protege o comparador se a linha
  // continuar chamando estes helpers. Sem render do componente inteiro (precisa
  // de router, store, dnd-kit e react-query), esta e a checagem barata que
  // percebe a volta do bug.
  const fonte = readFileSync(CAMINHO, 'utf8');

  it('nao multiplica preco pelo minimo do proprio produto', () => {
    expect(fonte).not.toMatch(/p\.price[^\n]*\*[^\n]*p\.minQuantity/);
    expect(fonte).not.toMatch(/p\.minQuantity[^\n]*\*[^\n]*p\.price/);
  });

  it('a linha de custo total chama custoTotalNormalizado e rotuloCustoTotal', () => {
    const linha = fonte
      .split('\n')
      .find((l) => l.includes('rotuloCustoTotal(qtdNormalizada)'));
    expect(linha).toBeDefined();
    expect(linha).toContain('custoTotalNormalizado(p.price, qtdNormalizada)');
  });
});
