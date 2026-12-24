import { describe, expect, it } from 'vitest';
import {
  MINIMO_DE_PROPOSTAS,
  ordenarPorTotal,
  totalDaProposta,
  ultimaVersaoPorFornecedor,
  type SupplierProposal,
} from '@/services/sicoob/supplierProposalService';

function proposta(over: Partial<SupplierProposal>): SupplierProposal {
  return {
    id: over.id ?? 'p1',
    quote_id: 'q1',
    cooperativa_id: null,
    fornecedor_id: null,
    fornecedor_nome: over.fornecedor_nome ?? 'Fornecedor A',
    versao: over.versao ?? 1,
    quantidade: over.quantidade ?? 100,
    valor_unitario: over.valor_unitario ?? 10,
    tributos: over.tributos ?? 0,
    frete: over.frete ?? 0,
    total_geral: over.total_geral ?? 1000,
    validade: null,
    prazo_entrega_dias: over.prazo_entrega_dias ?? null,
    observacoes: null,
    anexo_path: null,
    autor_id: null,
    created_at: '2026-12-01T00:00:00Z',
  };
}

describe('propostas de fornecedor (PLC-60)', () => {
  it('total comparavel soma unitario x quantidade, tributos e frete', () => {
    expect(totalDaProposta({ quantidade: 100, valor_unitario: 12.5, tributos: 90, frete: 40 })).toBe(
      1380,
    );
  });

  it('trata tributos e frete ausentes como zero', () => {
    expect(totalDaProposta({ quantidade: 10, valor_unitario: 2 })).toBe(20);
  });

  it('arredonda o total em centavos', () => {
    expect(totalDaProposta({ quantidade: 3, valor_unitario: 0.335 })).toBe(1.01);
  });

  it('mantem apenas a ultima versao de cada fornecedor', () => {
    const ultimas = ultimaVersaoPorFornecedor([
      proposta({ id: 'a1', fornecedor_nome: 'A', versao: 1 }),
      proposta({ id: 'a2', fornecedor_nome: 'A', versao: 3 }),
      proposta({ id: 'b1', fornecedor_nome: 'B', versao: 2 }),
    ]);

    expect(ultimas.map((p) => p.id).sort()).toEqual(['a2', 'b1']);
  });

  it('ordena da proposta mais barata para a mais cara', () => {
    const ordenadas = ordenarPorTotal([
      proposta({ id: 'caro', total_geral: 900 }),
      proposta({ id: 'barato', total_geral: 400 }),
    ]);

    expect(ordenadas.map((p) => p.id)).toEqual(['barato', 'caro']);
  });

  it('desempata pelo menor prazo de entrega', () => {
    const ordenadas = ordenarPorTotal([
      proposta({ id: 'lento', total_geral: 500, prazo_entrega_dias: 20 }),
      proposta({ id: 'rapido', total_geral: 500, prazo_entrega_dias: 5 }),
    ]);

    expect(ordenadas.map((p) => p.id)).toEqual(['rapido', 'lento']);
  });

  it('a regra de concorrencia exige duas propostas distintas', () => {
    expect(MINIMO_DE_PROPOSTAS).toBe(2);
  });
});
