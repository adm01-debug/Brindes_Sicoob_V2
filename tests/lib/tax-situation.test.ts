import { describe, expect, it } from 'vitest';
import { formatTaxList, parseTaxList } from '@/lib/taxSituation';
import { taxSituationLines } from '@/components/pdf/proposal/ProposalTaxes';

describe('parseTaxList', () => {
  it('quebra por virgula, ponto e virgula e quebra de linha', () => {
    expect(parseTaxList('ICMS, PIS; COFINS\nIPI')).toEqual(['ICMS', 'PIS', 'COFINS', 'IPI']);
  });

  it('descarta item vazio para a proposta nao ganhar virgula solta', () => {
    expect(parseTaxList('ICMS,,  ,PIS,')).toEqual(['ICMS', 'PIS']);
  });

  it('remove repeticao sem diferenciar maiuscula de minuscula', () => {
    expect(parseTaxList('ICMS, icms, PIS')).toEqual(['ICMS', 'PIS']);
  });

  it('texto vazio vira lista vazia, e nao uma string vazia', () => {
    expect(parseTaxList('')).toEqual([]);
    expect(parseTaxList('   ')).toEqual([]);
  });
});

describe('formatTaxList', () => {
  it('volta para o formulario no mesmo separador que o usuario digita', () => {
    expect(formatTaxList(['ICMS', 'IPI'])).toBe('ICMS, IPI');
  });

  it('tolera nulo e item vazio, que sao estado legitimo de proposta sem declaracao', () => {
    expect(formatTaxList(null)).toBe('');
    expect(formatTaxList(undefined)).toBe('');
    expect(formatTaxList(['ICMS', ''])).toBe('ICMS');
  });

  it('ida e volta preserva o conteudo', () => {
    const itens = ['ICMS incluso', 'IPI por conta do cliente'];
    expect(parseTaxList(formatTaxList(itens))).toEqual(itens);
  });
});

describe('taxSituationLines', () => {
  it('declara o que esta incluido e o que fica para a nota', () => {
    const linhas = taxSituationLines({
      taxesIncluded: ['ICMS', 'PIS/COFINS'],
      taxesPending: ['IPI'],
    });
    expect(linhas[0]).toContain('ICMS, PIS/COFINS');
    expect(linhas[1]).toContain('IPI');
    expect(linhas[1]).toContain('Não incluídos');
  });

  it('sem declaracao, a proposta avisa que nao sabe em vez de fingir que esta tudo incluso', () => {
    const linhas = taxSituationLines({});
    expect(linhas).toHaveLength(1);
    expect(linhas[0]).toContain('Não informado');
  });

  it('ressalva do vendedor entra depois da situacao', () => {
    const linhas = taxSituationLines({
      taxesIncluded: ['ICMS'],
      taxNote: 'Isencao estadual conforme protocolo 21/2026.',
    });
    expect(linhas[1]).toBe('Isencao estadual conforme protocolo 21/2026.');
  });
});