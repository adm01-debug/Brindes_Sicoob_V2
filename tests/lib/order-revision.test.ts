import { describe, expect, it } from 'vitest';
import {
  descreverEfeito,
  escopoExigeDestino,
  escopoExigeQuantidade,
  motivoRevisaoValido,
  notaRecusaValida,
  pedidoAceitaRevisao,
  podeDecidirRevisao,
  quantidadeNovaValida,
  rotuloEscopo,
  variacaoTotal,
} from '@/lib/sicoob/orderRevision';

describe('PLB-39 revisao de pedido', () => {
  it('bloqueia revisao em pedido encerrado', () => {
    expect(pedidoAceitaRevisao('completed')).toBe(false);
    expect(pedidoAceitaRevisao('cancelled')).toBe(false);
    expect(pedidoAceitaRevisao('rejected')).toBe(false);
    expect(pedidoAceitaRevisao('in_production')).toBe(true);
    expect(pedidoAceitaRevisao(null)).toBe(false);
  });

  it('exige destino e quantidade conforme o escopo', () => {
    expect(escopoExigeDestino('destination_cancel')).toBe(true);
    expect(escopoExigeDestino('item_cancel')).toBe(false);
    expect(escopoExigeQuantidade('destination_quantity')).toBe(true);
    expect(escopoExigeQuantidade('item_cancel')).toBe(false);
  });

  it('quem solicitou nao decide', () => {
    const revisao = { status: 'pending' as const, solicitado_por: 'a' };
    expect(podeDecidirRevisao(revisao, 'a')).toBe(false);
    expect(podeDecidirRevisao(revisao, 'b')).toBe(true);
    expect(podeDecidirRevisao({ ...revisao, status: 'approved' }, 'b')).toBe(false);
    expect(podeDecidirRevisao(null, 'b')).toBe(false);
  });

  it('valida motivo e nota de recusa', () => {
    expect(motivoRevisaoValido('curto')).toBe(false);
    expect(motivoRevisaoValido('cliente reduziu a campanha pela metade')).toBe(true);
    expect(notaRecusaValida('nao')).toBe(false);
    expect(notaRecusaValida('sem orcamento neste ciclo')).toBe(true);
  });

  it('valida quantidade nova inteira e nao negativa', () => {
    expect(quantidadeNovaValida('0')).toBe(true);
    expect(quantidadeNovaValida('12')).toBe(true);
    expect(quantidadeNovaValida('1.5')).toBe(false);
    expect(quantidadeNovaValida('-1')).toBe(false);
    expect(quantidadeNovaValida('')).toBe(false);
    expect(quantidadeNovaValida(null)).toBe(false);
  });

  it('descreve efeito e variacao do total', () => {
    expect(variacaoTotal({ total_antes: 1000, total_depois: 750.5 })).toBe(-249.5);
    expect(rotuloEscopo('item_cancel')).toBe('Cancelar item');
    const texto = descreverEfeito({
      escopo: 'item_quantity',
      quantidade_antes: 10,
      quantidade_depois: 4,
      artes_invalidadas: 2,
      handoff_invalidado: 'h1',
    });
    expect(texto).toContain('10 -> 4');
    expect(texto).toContain('2 arte(s)');
    expect(texto).toContain('pacote ao fornecedor invalidado');
  });

  it('descreve cancelamento sem quantidade', () => {
    const texto = descreverEfeito({
      escopo: 'destination_cancel',
      quantidade_antes: 5,
      quantidade_depois: null,
      artes_invalidadas: 0,
      handoff_invalidado: null,
    });
    expect(texto).toContain('cancelado');
    expect(texto).not.toContain('arte(s)');
  });
});