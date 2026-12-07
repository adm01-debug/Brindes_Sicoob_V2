import { describe, expect, it } from 'vitest';
import {
  coberturaAcimaDoPiso,
  partes,
  rotasComSmoke,
  textoOuSemDados,
} from '@/pages/TestDashboard';

/**
 * FE-191: a tela /admin/saude-testes exibia numeros fixos (754 testes, 78% de
 * cobertura, "Pipeline: Sucesso") que nao vinham de lugar nenhum. Agora ela le
 * public/ci-health.json; ausencia de dado precisa virar "sem dados", nunca um
 * numero inventado.
 */
describe('TestDashboard sem dados fixos', () => {
  it('campo ausente vira "sem dados", nunca zero', () => {
    expect(textoOuSemDados(undefined)).toBe('sem dados');
    expect(textoOuSemDados(null)).toBe('sem dados');
    expect(textoOuSemDados(0)).toBe('0');
    expect(textoOuSemDados(33)).toBe('33');
  });

  it('smoke mostra contagem/total apenas quando o total existe', () => {
    expect(rotasComSmoke(33, 80)).toBe('33/80');
    expect(rotasComSmoke(33, null)).toBe('33');
    expect(rotasComSmoke(null, 80)).toBe('sem dados/80');
    expect(rotasComSmoke(undefined, undefined)).toBe('sem dados');
  });

  it('partes tolera snapshot nulo sem estourar', () => {
    const visto = partes(null);
    expect(visto.geradoEm).toBeNull();
    expect(visto.medidoEm).toBeNull();
    expect(visto.fonte).toBeNull();
    expect(visto.medida).toBeUndefined();
    expect(visto.piso).toBeUndefined();
  });

  it('cobertura so e considerada saudavel com medida e piso numericos', () => {
    const base = {
      gerado_em: '2026-12-07T00:00:00Z',
      cobertura: {
        fonte: 'scripts/coverage-baseline.json',
        medido_em: '2026-12-05',
        medida_atual: { lines: 26.29 },
        piso: { lines: 25.29 },
      },
      smoke: null,
      gates: {
        cobertura_minima_global: 25.29,
        cobertura_minima_criticos: 80,
        erros_de_tipagem: 0,
        falhas_e2e_permitidas: 0,
      },
    };
    expect(coberturaAcimaDoPiso(base)).toBe(true);
    expect(coberturaAcimaDoPiso(null)).toBe(false);
    expect(
      coberturaAcimaDoPiso({ ...base, cobertura: { ...base.cobertura, medida_atual: null } }),
    ).toBe(false);
  });
});
