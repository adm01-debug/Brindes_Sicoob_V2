import { describe, expect, it } from 'vitest';
import {
  conferirKit,
  volumeCaixa,
  ocupacao,
  aprovadoAutomaticamente,
  resumoFisico,
  EFICIENCIA_EMPACOTAMENTO,
  type DimensoesCaixa,
} from '@/lib/sicoob/kit-physical-fit';

const caixa = (p: Partial<DimensoesCaixa> = {}): DimensoesCaixa => ({
  largura_cm: 20,
  altura_cm: 10,
  profundidade_cm: 10,
  peso_maximo_g: 5000,
  ...p,
});

describe('volumeCaixa', () => {
  it('multiplica as tres dimensoes', () => {
    expect(volumeCaixa(caixa())).toBe(2000);
  });

  it('falta uma dimensao = sem volume', () => {
    expect(volumeCaixa(caixa({ altura_cm: null }))).toBeNull();
  });

  it('dimensao zero nao vira volume zero silencioso', () => {
    expect(volumeCaixa(caixa({ largura_cm: 0 }))).toBeNull();
  });
});

describe('ocupacao', () => {
  it('usa o volume util, nao o bruto', () => {
    expect(ocupacao(750, 1000)).toBe(100);
    expect(ocupacao(375, 1000)).toBe(50);
  });

  it('volume util nulo devolve null', () => {
    expect(ocupacao(100, null)).toBeNull();
  });

  it('arredonda para uma casa', () => {
    expect(ocupacao(100, 1000)).toBe(13.3);
  });
});

describe('conferirKit', () => {
  it('kit que cabe gera situacao completa', () => {
    const r = conferirKit(caixa(), [{ quantidade: 10, volume_unitario_cm3: 100, peso_unitario_g: 100 }]);
    expect(r.situacao).toBe('completo');
    if (r.situacao === 'completo') {
      expect(r.ocupacao_percent).toBe(66.7);
      expect(r.peso_total_g).toBe(1000);
      expect(r.excede_peso).toBe(false);
    }
  });

  it('caixa sem dimensao pede revisao tecnica em vez de chutar', () => {
    const r = conferirKit(caixa({ profundidade_cm: null }), [
      { quantidade: 1, volume_unitario_cm3: 10, peso_unitario_g: 10 },
    ]);
    expect(r.situacao).toBe('revisao_tecnica');
    if (r.situacao === 'revisao_tecnica') expect(r.motivo).toContain('largura, altura e profundidade');
  });

  it('item sem volume pede revisao tecnica e diz quantos', () => {
    const r = conferirKit(caixa(), [
      { quantidade: 1, volume_unitario_cm3: 10, peso_unitario_g: 10 },
      { quantidade: 2, volume_unitario_cm3: null, peso_unitario_g: 10 },
      { quantidade: 1, volume_unitario_cm3: 0, peso_unitario_g: 10 },
    ]);
    expect(r.situacao).toBe('revisao_tecnica');
    if (r.situacao === 'revisao_tecnica') expect(r.motivo).toContain('2 item(ns)');
  });

  it('kit sem itens pede revisao', () => {
    expect(conferirKit(caixa(), []).situacao).toBe('revisao_tecnica');
  });

  it('sinaliza peso acima do suportado', () => {
    const r = conferirKit(caixa({ peso_maximo_g: 100 }), [
      { quantidade: 10, volume_unitario_cm3: 10, peso_unitario_g: 50 },
    ]);
    expect(r.situacao).toBe('completo');
    if (r.situacao === 'completo') expect(r.excede_peso).toBe(true);
  });

  it('sem peso maximo nao inventa limite', () => {
    const r = conferirKit(caixa({ peso_maximo_g: null }), [
      { quantidade: 1, volume_unitario_cm3: 10, peso_unitario_g: 999_999 },
    ]);
    if (r.situacao === 'completo') expect(r.excede_peso).toBe(false);
  });
});

describe('aprovadoAutomaticamente', () => {
  it('revisao tecnica nunca passa sozinho', () => {
    expect(aprovadoAutomaticamente({ situacao: 'revisao_tecnica', motivo: 'x' })).toBe(false);
  });

  it('ocupacao acima de 100 reprova', () => {
    expect(
      aprovadoAutomaticamente({ situacao: 'completo', ocupacao_percent: 101, peso_total_g: 1, excede_peso: false }),
    ).toBe(false);
  });

  it('exatamente 100 passa', () => {
    expect(
      aprovadoAutomaticamente({ situacao: 'completo', ocupacao_percent: 100, peso_total_g: 1, excede_peso: false }),
    ).toBe(true);
  });

  it('excesso de peso reprova mesmo com volume livre', () => {
    expect(
      aprovadoAutomaticamente({ situacao: 'completo', ocupacao_percent: 30, peso_total_g: 9999, excede_peso: true }),
    ).toBe(false);
  });
});

describe('resumoFisico', () => {
  it('traduz o resultado para a tela', () => {
    expect(
      resumoFisico({ situacao: 'completo', ocupacao_percent: 40, peso_total_g: 1, excede_peso: false }),
    ).toContain('cabe com folga');
    expect(
      resumoFisico({ situacao: 'completo', ocupacao_percent: 90, peso_total_g: 1, excede_peso: false }),
    ).toContain('sem folga');
    expect(
      resumoFisico({ situacao: 'completo', ocupacao_percent: 120, peso_total_g: 1, excede_peso: false }),
    ).toContain('não cabe');
  });

  it('revisao tecnica repete o motivo', () => {
    expect(resumoFisico({ situacao: 'revisao_tecnica', motivo: 'falta volume' })).toContain('falta volume');
  });
});

describe('paridade com o kit builder', () => {
  it('usa a mesma eficiencia de empacotamento do volume-calculator', () => {
    expect(EFICIENCIA_EMPACOTAMENTO).toBe(0.75);
  });
});

describe('dimensão interna da caixa (SIC-090)', () => {
  it('prefere o vão interno à dimensão externa', () => {
    const externa = volumeCaixa({ largura_cm: 30, altura_cm: 20, profundidade_cm: 15, peso_maximo_g: null });
    const interna = volumeCaixa({
      largura_cm: 30,
      altura_cm: 20,
      profundidade_cm: 15,
      largura_interna_cm: 27,
      altura_interna_cm: 18,
      profundidade_interna_cm: 13,
      peso_maximo_g: null,
    });
    expect(externa).toBe(9000);
    expect(interna).toBe(27 * 18 * 13);
  });

  it('usa a externa quando só parte do vão interno foi informada', () => {
    const volume = volumeCaixa({
      largura_cm: 30,
      altura_cm: 20,
      profundidade_cm: 15,
      largura_interna_cm: 27,
      peso_maximo_g: null,
    });
    expect(volume).toBe(9000);
  });
});
