import { describe, expect, it } from 'vitest';
import { cotacaoParaOrcamento } from '@/components/kit-builder/FreightEstimator';
import type { FreightQuote } from '@/lib/freight-estimate';

const REFERENCIA: FreightQuote = {
  method: 'transportadora',
  totalWeightKg: 2,
  total: 24,
  perUnit: 8,
  assumedReference: true,
};

describe('PLB-09: cotação do estimador para o orçamento', () => {
  it('usa a tarifa real do espelho quando existe, mesmo com destino pendente', () => {
    const resultado = cotacaoParaOrcamento(
      [{ id: 't1', nome: 'Transportadora A', total: 57.5 }],
      { ...REFERENCIA, uf: 'MG', assumedReference: false },
      3,
    );
    expect(resultado).toEqual(expect.objectContaining({
      total: 57.5,
      perUnit: 57.5 / 3,
      uf: 'MG',
      assumedReference: false,
    }));
  });

  it('não repassa a referência SP quando nenhum destino foi informado', () => {
    expect(cotacaoParaOrcamento([], REFERENCIA, 3)).toBeNull();
  });

  it('repasa a estimativa por destino quando não há tarifa real', () => {
    const porDestino: FreightQuote = { ...REFERENCIA, uf: 'RS', assumedReference: false };
    expect(cotacaoParaOrcamento([], porDestino, 2)).toEqual(porDestino);
  });

  it('ignora tarifa real inválida ou zerada', () => {
    const porDestino: FreightQuote = { ...REFERENCIA, uf: 'BA', assumedReference: false };
    expect(cotacaoParaOrcamento([{ id: 't1', nome: 'A', total: 0 }], porDestino, 1)).toEqual(porDestino);
    expect(cotacaoParaOrcamento([{ id: 't1', nome: 'A', total: Number.NaN }], porDestino, 1)).toEqual(porDestino);
  });
});
