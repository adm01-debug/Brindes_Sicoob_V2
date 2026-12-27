/**
 * SIC-090 — o orcamento do kit so passa se a conta fisica fechar.
 * O calculo existia apenas no navegador; estes testes fixam o lado do servidor.
 */
import { describe, expect, it } from 'vitest';
import {
  EFICIENCIA_EMPACOTAMENTO,
  conferirComposicao,
  lerDimensoesCaixa,
  lerItemFisico,
  payloadConferencia,
} from '../../supabase/functions/sicoob-kit-quote/physical.ts';

const caixa = (extra: Record<string, unknown> = {}) =>
  lerDimensoesCaixa({ width_cm: 30, height_cm: 20, length_cm: 15, ...extra });

const item = (volume: number | null, peso: number | null = 10) => lerItemFisico({
  internal_width_cm: volume === null ? null : volume,
  internal_height_cm: volume === null ? null : 1,
  internal_length_cm: volume === null ? null : 1,
  weight_g: peso,
});

describe('leitura do dado fisico do catalogo', () => {
  it('prefere a dimensao interna da caixa', () => {
    const dimensoes = caixa({
      internal_width_cm: 27,
      internal_height_cm: 18,
      internal_length_cm: 13,
    });
    expect(dimensoes.largura_interna_cm).toBe(27);
    expect(dimensoes.largura_cm).toBe(30);
  });

  it('trata zero e negativo como ausencia de dado', () => {
    expect(lerDimensoesCaixa({ width_cm: 0, height_cm: -3, length_cm: 'abc' })).toEqual({
      largura_cm: null,
      altura_cm: null,
      profundidade_cm: null,
      largura_interna_cm: null,
      altura_interna_cm: null,
      profundidade_interna_cm: null,
    });
  });

  it('cai para box_volume_cm3 quando nao ha dimensao de item', () => {
    expect(lerItemFisico({ box_volume_cm3: 120, weight_g: 45 })).toEqual({ volume_cm3: 120, weight_g: 45 });
  });
});

describe('conferencia da composicao', () => {
  it('aprova kit que ocupa ate a capacidade util', () => {
    // 30 x 20 x 15 x 0.75 = 6750 cm3 uteis
    const resultado = conferirComposicao(caixa(), [{ quantidade: 1000, fisico: item(6) }]);
    expect(resultado.calculavel).toBe(true);
    expect(resultado.ocupacao_percent).toBe(88.9);
    expect(resultado.cabe).toBe(true);
  });

  it('reprova kit que passa de 100%', () => {
    const resultado = conferirComposicao(caixa(), [{ quantidade: 2000, fisico: item(6) }]);
    expect(resultado.ocupacao_percent).toBe(177.8);
    expect(resultado.cabe).toBe(false);
  });

  it('usa o vao interno quando a caixa informa as duas dimensoes', () => {
    const externa = conferirComposicao(caixa(), [{ quantidade: 500, fisico: item(6) }]);
    const interna = conferirComposicao(
      caixa({ internal_width_cm: 27, internal_height_cm: 18, internal_length_cm: 13 }),
      [{ quantidade: 500, fisico: item(6) }],
    );
    expect(interna.ocupacao_percent!).toBeGreaterThan(externa.ocupacao_percent!);
  });

  it('nao aprova no escuro quando o item nao tem dimensao', () => {
    const resultado = conferirComposicao(caixa(), [{ quantidade: 10, fisico: item(null) }]);
    expect(resultado.calculavel).toBe(false);
    expect(resultado.ocupacao_percent).toBeNull();
  });

  it('nao aprova quando a caixa nao tem dimensao', () => {
    const resultado = conferirComposicao(lerDimensoesCaixa({}), [{ quantidade: 1, fisico: item(6) }]);
    expect(resultado.calculavel).toBe(false);
  });

  it('nao aprova composicao sem itens', () => {
    expect(conferirComposicao(caixa(), []).calculavel).toBe(false);
  });

  it('soma o peso independente de haver dimensao', () => {
    const resultado = conferirComposicao(caixa(), [
      { quantidade: 10, fisico: item(6, 25) },
      { quantidade: 4, fisico: item(null, 5) },
    ]);
    expect(resultado.peso_total_g).toBe(270);
  });
});

describe('payload para o SQL', () => {
  it('leva as duas dimensoes e a quantidade de cada item', () => {
    const payload = payloadConferencia(caixa({ internal_width_cm: 27 }), [{ quantidade: 3, fisico: item(6, 25) }]);
    expect(payload.box.internal_width_cm).toBe(27);
    expect(payload.box.width_cm).toBe(30);
    expect(payload.items).toEqual([{ volume_cm3: 6, weight_g: 25, quantity: 3 }]);
  });

  it('mantem o fator de empacotamento igual ao do montador', () => {
    expect(EFICIENCIA_EMPACOTAMENTO).toBe(0.75);
  });
});
