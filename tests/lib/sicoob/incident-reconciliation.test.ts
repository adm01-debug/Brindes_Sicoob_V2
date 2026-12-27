import { describe, expect, it } from 'vitest';
import {
  reconciliar,
  taxaDevolucao,
  faixaDevolucao,
  porSolucao,
  type IncidentOutcomeRow,
} from '@/lib/sicoob/incident-reconciliation';

const row = (p: Partial<IncidentOutcomeRow>): IncidentOutcomeRow => ({
  order_id: 'o1',
  solucao: 'reposicao',
  valor_afetado: 100,
  quantidade: 1,
  ativo: true,
  created_at: '2026-01-01T00:00:00Z',
  ...p,
});

describe('reconciliar', () => {
  it('separa devolução em dinheiro de reposição de mercadoria', () => {
    const r = reconciliar([
      row({ solucao: 'credito', valor_afetado: 50 }),
      row({ solucao: 'reembolso', valor_afetado: 25.5 }),
      row({ solucao: 'reposicao', valor_afetado: 200, quantidade: 2 }),
    ]);
    expect(r.devolucao).toBe(75.5);
    expect(r.reposicao).toBe(200);
    expect(r.totalAfetado).toBe(275.5);
    expect(r.unidades).toBe(4);
  });

  it('ignora baixa revogada, mas conta que ela existiu', () => {
    const r = reconciliar([
      row({ solucao: 'credito', valor_afetado: 80 }),
      row({ solucao: 'credito', valor_afetado: 999, ativo: false }),
    ]);
    expect(r.devolucao).toBe(80);
    expect(r.revogadas).toBe(1);
  });

  it('nao duplica pedido no total de pedidos', () => {
    const r = reconciliar([
      row({ order_id: 'a', valor_afetado: 10 }),
      row({ order_id: 'a', valor_afetado: 10 }),
      row({ order_id: 'b', valor_afetado: 10 }),
    ]);
    expect(r.pedidos).toBe(2);
  });

  it('sem_acao entra no total mas em lugar nenhum de devolucao/reposicao', () => {
    const r = reconciliar([row({ solucao: 'sem_acao', valor_afetado: 30 })]);
    expect(r.semAcao).toBe(30);
    expect(r.devolucao).toBe(0);
    expect(r.reposicao).toBe(0);
  });

  it('nao acumula erro de ponto flutuante em centavos', () => {
    const r = reconciliar([
      row({ valor_afetado: 0.1 }),
      row({ valor_afetado: 0.2 }),
    ]);
    expect(r.reposicao).toBe(0.3);
  });

  it('soma vazia da zero', () => {
    const r = reconciliar([]);
    expect(r.totalAfetado).toBe(0);
    expect(r.pedidos).toBe(0);
  });
});

describe('taxaDevolucao', () => {
  it('calcula percentual sobre o faturamento', () => {
    expect(taxaDevolucao(250, 10000)).toBe(2.5);
  });

  it('sem faturamento devolve null em vez de Infinity', () => {
    expect(taxaDevolucao(100, 0)).toBeNull();
    expect(taxaDevolucao(100, Number.NaN)).toBeNull();
  });
});

describe('faixaDevolucao', () => {
  it('classifica 2% e 5% como limites', () => {
    expect(faixaDevolucao(null)).toBe('ok');
    expect(faixaDevolucao(1.99)).toBe('ok');
    expect(faixaDevolucao(2)).toBe('atencao');
    expect(faixaDevolucao(4.99)).toBe('atencao');
    expect(faixaDevolucao(5)).toBe('critico');
  });
});

describe('porSolucao', () => {
  it('devolve as cinco solucoes mesmo com zero', () => {
    const lista = porSolucao([row({ solucao: 'credito', valor_afetado: 40 })]);
    expect(lista).toHaveLength(5);
    expect(lista.find((l) => l.solucao === 'credito')?.valor).toBe(40);
    expect(lista.find((l) => l.solucao === 'reembolso')?.valor).toBe(0);
  });
});
