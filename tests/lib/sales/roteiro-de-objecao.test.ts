import { describe, expect, it } from 'vitest';
import { letrasFaltantesNoOrcamento, roteiroDeObjecao, type DadosDoOrcamento } from '@/lib/sales/roteiro-de-objecao';

const dadosVazios: DadosDoOrcamento = {
  itens: 0,
  quantidadeTotal: 0,
  valorTotal: 0,
  temCliente: false,
  temContato: false,
  temObservacao: false,
  entregaEm: null,
};

const dadosCompletos: DadosDoOrcamento = {
  itens: 2,
  quantidadeTotal: 150,
  valorTotal: 4500,
  temCliente: true,
  temContato: true,
  temObservacao: true,
  entregaEm: '2026-12-20',
};

const cenarioBase = {
  descontoPercentual: 0,
  limiteDeDescontoPercentual: 10,
  entregaEm: null as string | null,
  temPrecoStale: false,
  faltamLetrasBrinde: [] as ReturnType<typeof letrasFaltantesNoOrcamento>,
};

describe('roteiroDeObjecao', () => {
  it('prioriza o desconto acima do teto e mostra o excedente', () => {
    const roteiro = roteiroDeObjecao({ ...cenarioBase, descontoPercentual: 12 });
    expect(roteiro?.titulo).toContain('acima do seu teto');
    expect(roteiro?.titulo).toContain('2,0%');
    expect(roteiro?.fala).toContain('12,0%');
  });

  it('responde ao preço não confirmado com ancoragem de valor', () => {
    const roteiro = roteiroDeObjecao({ ...cenarioBase, temPrecoStale: true });
    expect(roteiro?.play.id).toBe('ancoragem-valor');
    expect(roteiro?.fala).toContain('confirmo o preço com o fornecedor');
  });

  it('usa a data de entrega como âncora de prazo', () => {
    const roteiro = roteiroDeObjecao({ ...cenarioBase, entregaEm: '2026-12-20' });
    expect(roteiro?.play.id).toBe('urgencia-data');
    expect(roteiro?.fala).toContain('20/12/2026');
  });

  it('cai na descoberta quando o orçamento está sem pendência mas falta uma letra', () => {
    const roteiro = roteiroDeObjecao({ ...cenarioBase, faltamLetrasBrinde: ['R'] });
    expect(roteiro?.play.category).toBe('descoberta');
    expect(roteiro?.play.brindeLetter).toBe('R');
  });

  it('não inventa objeção quando não há nada a responder', () => {
    expect(roteiroDeObjecao(cenarioBase)).toBeNull();
  });
});

describe('letrasFaltantesNoOrcamento', () => {
  it('acusa todas as letras num orçamento em branco', () => {
    expect(letrasFaltantesNoOrcamento(dadosVazios)).toEqual(['B', 'R', 'I', 'N', 'D', 'E']);
  });

  it('não acusa nada quando o orçamento está completo', () => {
    expect(letrasFaltantesNoOrcamento(dadosCompletos)).toEqual([]);
  });

  it('acusa apenas o que o próprio orçamento prova que falta', () => {
    expect(letrasFaltantesNoOrcamento({ ...dadosCompletos, entregaEm: null, temObservacao: false }))
      .toEqual(['I', 'D']);
  });
});