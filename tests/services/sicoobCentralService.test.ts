import { describe, expect, it } from 'vitest';

import { CENTRAL_SCOPE_LABEL, summarizeCentralPanel, type CentralPanelRow } from '@/services/sicoobCentralService';

describe('SIC-002 — painel da Central', () => {
  it('soma o consolidado por Singular', () => {
    const rows: CentralPanelRow[] = [
      {
        cooperativa_id: 'a',
        cooperativa_nome: 'Singular A',
        pedidos: 3,
        valor_total: 1500.5,
        aprovados: 2,
        valor_aprovado: 1000,
        ultimo_pedido_em: '2026-12-01T10:00:00Z',
      },
      {
        cooperativa_id: 'b',
        cooperativa_nome: 'Singular B',
        pedidos: 1,
        valor_total: 250,
        aprovados: 0,
        valor_aprovado: 0,
        ultimo_pedido_em: null,
      },
    ];

    expect(summarizeCentralPanel(rows)).toEqual({
      singulares: 2,
      pedidos: 4,
      valorTotal: 1750.5,
      valorAprovado: 1000,
    });
  });

  it('devolve zeros quando a Central não tem Singular com pedido no período', () => {
    expect(summarizeCentralPanel([])).toEqual({
      singulares: 0,
      pedidos: 0,
      valorTotal: 0,
      valorAprovado: 0,
    });
  });

  it('tolera valor nulo vindo da agregação', () => {
    const rows = [
      {
        cooperativa_id: 'a',
        cooperativa_nome: 'Singular A',
        pedidos: 0,
        valor_total: null,
        aprovados: 0,
        valor_aprovado: null,
        ultimo_pedido_em: null,
      },
    ] as unknown as CentralPanelRow[];
    expect(summarizeCentralPanel(rows).valorTotal).toBe(0);
  });

  it('rotula os escopos', () => {
    expect(CENTRAL_SCOPE_LABEL.leitura).toBe('Leitura');
    expect(CENTRAL_SCOPE_LABEL.gestao).toBe('Gestão');
  });
});
