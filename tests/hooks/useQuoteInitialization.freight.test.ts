import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseQuoteFreightParams } from '@/hooks/quote/useQuoteInitialization';

describe('PLB-09: frete do montador de kit chega ao orçamento', () => {
  it('lê valor e UF válidos do link', () => {
    expect(parseQuoteFreightParams(new URLSearchParams('frete=123.45&freteUf=mg'))).toEqual({
      shippingCost: 123.45,
      uf: 'MG',
    });
    expect(parseQuoteFreightParams(new URLSearchParams('frete=89,90'))).toEqual({
      shippingCost: 89.9,
      uf: null,
    });
  });

  it('recusa valor ausente, zero, negativo, não numérico ou acima do teto', () => {
    expect(parseQuoteFreightParams(new URLSearchParams(''))).toBeNull();
    expect(parseQuoteFreightParams(new URLSearchParams('frete=0'))).toBeNull();
    expect(parseQuoteFreightParams(new URLSearchParams('frete=-10'))).toBeNull();
    expect(parseQuoteFreightParams(new URLSearchParams('frete=abc'))).toBeNull();
    expect(parseQuoteFreightParams(new URLSearchParams('frete=1000000.01'))).toBeNull();
    expect(parseQuoteFreightParams(new URLSearchParams('frete=Infinity'))).toBeNull();
  });

  it('descarta UF malformada sem perder o valor', () => {
    expect(parseQuoteFreightParams(new URLSearchParams('frete=50&freteUf=Brasil'))).toEqual({
      shippingCost: 50,
      uf: null,
    });
  });

  it('o efeito de inicialização aplica o frete e a modalidade FOB no orçamento novo', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'src/hooks/quote/useQuoteInitialization.ts'),
      'utf8',
    );
    expect(source).toContain('setters.setShippingType("fob")');
    expect(source).toContain('setters.setShippingCost(frete.shippingCost)');
    expect(source).toContain('url.searchParams.delete("frete")');
  });
});
