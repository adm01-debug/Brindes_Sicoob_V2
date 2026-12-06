import { describe, expect, it } from 'vitest';
import {
  UF_OPTIONS,
  baseFreightPrice,
  estimateFreight,
  regionFactor,
} from '@/lib/freight-estimate';

describe('regionFactor', () => {
  it('usa fator 1 para SP', () => {
    expect(regionFactor('SP')).toBe(1);
    expect(regionFactor('sp')).toBe(1);
  });

  it('trata UF vazia como referencia (fator 1)', () => {
    expect(regionFactor('')).toBe(1);
    expect(regionFactor(null)).toBe(1);
    expect(regionFactor(undefined)).toBe(1);
  });

  it('cobra mais caro quanto mais distante o destino', () => {
    expect(regionFactor('RJ')).toBeGreaterThan(regionFactor('SP'));
    expect(regionFactor('AM')).toBeGreaterThan(regionFactor('RS'));
  });

  it('UF desconhecida cai no maior fator, nunca no mais barato', () => {
    const maxFactor = Math.max(...UF_OPTIONS.map((uf) => regionFactor(uf)));
    expect(regionFactor('ZZ')).toBe(maxFactor);
  });
});

describe('baseFreightPrice', () => {
  it('escolhe a faixa de peso correta', () => {
    expect(baseFreightPrice('pac', 0.5)).toBe(15);
    expect(baseFreightPrice('pac', 10)).toBe(35);
    expect(baseFreightPrice('pac', 40)).toBe(95);
  });

  it('usa a ultima faixa acima do teto', () => {
    expect(baseFreightPrice('transportadora', 500)).toBe(120);
  });
});

describe('estimateFreight', () => {
  it('sem destino, aplica referencia SP e sinaliza a suposicao', () => {
    const quote = estimateFreight({ method: 'pac', totalWeightKg: 10, quantity: 200 });
    expect(quote.assumedReference).toBe(true);
    expect(quote.total).toBe(35);
    expect(quote.perUnit).toBe(0.18);
  });

  it('com destino, aplica o fator da UF', () => {
    const sp = estimateFreight({ method: 'pac', totalWeightKg: 10, quantity: 200, uf: 'SP' });
    const rj = estimateFreight({ method: 'pac', totalWeightKg: 10, quantity: 200, uf: 'RJ' });
    expect(rj.total).toBeGreaterThan(sp.total);
    expect(rj.assumedReference).toBe(false);
    expect(rj.uf).toBe('RJ');
  });

  it('normaliza UF em minusculas e com espacos', () => {
    const quote = estimateFreight({ method: 'pac', totalWeightKg: 10, quantity: 200, uf: '  mg ' });
    expect(quote.uf).toBe('MG');
    expect(quote.total).toBe(39.2);
  });

  it('divide por kit sem perder centavos', () => {
    const quote = estimateFreight({ method: 'sedex', totalWeightKg: 1, quantity: 3, uf: 'SP' });
    expect(quote.perUnit).toBe(7.5);
    expect(Number.isInteger(quote.perUnit * 100)).toBe(true);
  });

  it('quantidade zero nao gera divisao infinita', () => {
    const quote = estimateFreight({ method: 'pac', totalWeightKg: 1, quantity: 0 });
    expect(Number.isFinite(quote.perUnit)).toBe(true);
    expect(quote.perUnit).toBe(15);
  });
});
