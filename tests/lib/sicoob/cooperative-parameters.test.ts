import { describe, expect, it } from 'vitest';
import {
  PARAMETROS_PADRAO,
  CAMPOS_PARAMETRO,
  validarParametros,
  validarMotivo,
  diferencas,
  comPadroes,
  atendeMinimo,
} from '@/lib/sicoob/cooperative-parameters';

describe('PARAMETROS_PADRAO', () => {
  it('tem uma entrada para cada campo declarado', () => {
    expect(Object.keys(PARAMETROS_PADRAO).sort()).toEqual(
      CAMPOS_PARAMETRO.map((c) => c.chave).sort(),
    );
  });

  it('espelha os defaults da migration', () => {
    expect(PARAMETROS_PADRAO).toEqual({
      janela_pedido_dias: 30,
      prazo_ocorrencia_dias: 90,
      minimo_pedido_valor: 0,
      sla_atendimento_horas: 48,
    });
  });
});

describe('validarParametros', () => {
  it('aceita o padrao inteiro', () => {
    expect(validarParametros(PARAMETROS_PADRAO)).toEqual([]);
  });

  it('recusa texto no lugar de numero', () => {
    const erros = validarParametros({ ...PARAMETROS_PADRAO, janela_pedido_dias: 'trinta' });
    expect(erros).toHaveLength(1);
    expect(erros[0].campo).toBe('janela_pedido_dias');
  });

  it('recusa zero em prazo, que travaria o fluxo', () => {
    const erros = validarParametros({ ...PARAMETROS_PADRAO, prazo_ocorrencia_dias: 0 });
    expect(erros.map((e) => e.campo)).toEqual(['prazo_ocorrencia_dias']);
  });

  it('permite minimo zero (sem mínimo)', () => {
    expect(validarParametros({ ...PARAMETROS_PADRAO, minimo_pedido_valor: 0 })).toEqual([]);
  });

  it('recusa dias fracionados', () => {
    const erros = validarParametros({ ...PARAMETROS_PADRAO, janela_pedido_dias: 2.5 });
    expect(erros).toHaveLength(1);
  });

  it('recusa moeda acima do teto', () => {
    const erros = validarParametros({ ...PARAMETROS_PADRAO, minimo_pedido_valor: 20_000_000 });
    expect(erros).toHaveLength(1);
  });

  it('aceita valor monetario com centavos', () => {
    expect(validarParametros({ ...PARAMETROS_PADRAO, minimo_pedido_valor: 150.75 })).toEqual([]);
  });
});

describe('validarMotivo', () => {
  it('exige motivo com substancia', () => {
    expect(validarMotivo('')).not.toBeNull();
    expect(validarMotivo('abc')).not.toBeNull();
    expect(validarMotivo('   abc   ')).not.toBeNull();
  });

  it('aceita motivo util', () => {
    expect(validarMotivo('Nova política aprovada em assembleia')).toBeNull();
  });

  it('recusa excesso de tamanho', () => {
    expect(validarMotivo('x'.repeat(501))).not.toBeNull();
  });
});

describe('diferencas', () => {
  it('lista apenas o que mudou', () => {
    const mudou = diferencas(PARAMETROS_PADRAO, { ...PARAMETROS_PADRAO, sla_atendimento_horas: 24 });
    expect(mudou).toEqual([{ campo: 'sla_atendimento_horas', de: 48, para: 24 }]);
  });

  it('sem mudanca devolve lista vazia', () => {
    expect(diferencas(PARAMETROS_PADRAO, PARAMETROS_PADRAO)).toEqual([]);
  });
});

describe('comPadroes', () => {
  it('sem dados devolve os padroes', () => {
    expect(comPadroes(null)).toEqual(PARAMETROS_PADRAO);
  });

  it('preenche so os campos presentes e validos', () => {
    const r = comPadroes({ janela_pedido_dias: '15', prazo_ocorrencia_dias: 'abc' });
    expect(r.janela_pedido_dias).toBe(15);
    expect(r.prazo_ocorrencia_dias).toBe(PARAMETROS_PADRAO.prazo_ocorrencia_dias);
  });
});

describe('atendeMinimo', () => {
  it('compara valor do pedido com o minimo', () => {
    expect(atendeMinimo(100, 0)).toBe(true);
    expect(atendeMinimo(99.99, 100)).toBe(false);
    expect(atendeMinimo(100, 100)).toBe(true);
  });

  it('minimo invalido nao bloqueia o pedido', () => {
    expect(atendeMinimo(50, Number.NaN)).toBe(true);
  });

  it('valor do pedido invalido nao passa', () => {
    expect(atendeMinimo(Number.NaN, 10)).toBe(false);
  });
});
