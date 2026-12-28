import { describe, expect, it } from 'vitest';
import {
  agruparPorDestino,
  motivoPendencia,
  perdaLiquida,
  resumoEmTexto,
  situacaoDaLinha,
  valorRecuperado,
  type CampaignClosingRow,
  type CampaignClosingSummary,
} from '@/lib/sicoob/campaignClosing';

const base: CampaignClosingRow = {
  pa_id: 'pa-1',
  pa_nome: 'PA Centro',
  order_item_id: 'item-1',
  product_name: 'Caneca',
  quantity: 100,
  distributed: 100,
  in_production: 0,
  produced: 100,
  rejected: 0,
  incident_quantity: 0,
  credit_quantity: 0,
  refund_quantity: 0,
  replacement_quantity: 0,
  incident_value: 0,
  credit_value: 0,
  refund_value: 0,
  pendente_distribuicao: 0,
  fecha_em_quantidade: true,
};

const summary: CampaignClosingSummary = {
  destinos: 3,
  itens: 4,
  valor_planejado: 10000,
  valor_perdido: 800,
  valor_creditado: 500,
  valor_reembolsado: 100,
  itens_em_aberto: 0,
  pode_encerrar: true,
  motivo_bloqueio: null,
};

describe('fechamento de campanha', () => {
  it('perda liquida desconta o que voltou ao cooperado', () => {
    expect(valorRecuperado(summary)).toBe(600);
    expect(perdaLiquida(summary)).toBe(200);
  });

  it('nao deixa a perda liquida ficar negativa', () => {
    expect(perdaLiquida({ ...summary, valor_perdido: 100, valor_creditado: 900 })).toBe(0);
  });

  it('pendencia prioriza o motivo vindo do banco', () => {
    expect(motivoPendencia({ ...summary, pode_encerrar: false, motivo_bloqueio: 'Ainda há quantidade sem destino definido.' }))
      .toBe('Ainda há quantidade sem destino definido.');
  });

  it('campanha sem pedido explica o vazio em vez de dizer que pode encerrar', () => {
    expect(motivoPendencia({ ...summary, itens: 0 })).toBe('A campanha ainda não tem pedido vinculado.');
  });

  it('situacao da linha segue a ordem falta distribuir, producao, perda, fechado', () => {
    expect(situacaoDaLinha({ ...base, pendente_distribuicao: 20 }).rotulo).toBe('Falta distribuir');
    expect(situacaoDaLinha({ ...base, in_production: 30 }).rotulo).toBe('Em produção');
    expect(situacaoDaLinha({ ...base, incident_value: 50 }).rotulo).toBe('Com perda');
    expect(situacaoDaLinha(base).rotulo).toBe('Fechado');
  });

  it('agrupa por destino somando quantidade, pendencia e perda', () => {
    const outros = agruparPorDestino([
      base,
      { ...base, order_item_id: 'item-2', distributed: 40, quantity: 60, pendente_distribuicao: 20, incident_value: 90 },
      { ...base, pa_id: 'pa-2', pa_nome: 'PA Norte', distributed: 10 },
    ]);
    expect(outros).toHaveLength(2);
    const centro = outros.find(d => d.paId === 'pa-1');
    expect(centro?.quantidade).toBe(140);
    expect(centro?.pendente).toBe(20);
    expect(centro?.perdido).toBe(90);
    expect(outros[0].pa_nome).toBe('PA Centro');
  });

  it('resumo em texto mostra creditado e reembolsado so quando existem', () => {
    const completo = resumoEmTexto(summary);
    expect(completo).toHaveLength(4);
    const simples = resumoEmTexto({ ...summary, valor_creditado: 0, valor_reembolsado: 0 });
    expect(simples).toHaveLength(2);
  });
});
