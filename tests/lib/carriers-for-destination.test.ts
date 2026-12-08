import { describe, expect, it } from 'vitest';
import { carrierOptionFromEspelho, carriersForUf } from '@/lib/carriers-for-destination';
import type { TransportadoraEspelho } from '@/components/admin/suppliers-manager/suppliers-from-singu';

const base = {
  cnpj: '00.000.000/0001-00',
  razao_social: 'Transportadora X LTDA',
  status: 'ATIVO',
  tipo_transporte: 'rodoviario',
  tipo_frete: 'CIF',
  homologado: false,
  score_geral: null,
};

function transp(over: Partial<TransportadoraEspelho>): TransportadoraEspelho {
  return {
    source_id: 'x',
    nome_fantasia: null,
    estados_atendidos: null,
    ...base,
    ativo: true,
    ...over,
  } as TransportadoraEspelho;
}

describe('carrierOptionFromEspelho', () => {
  it('prefere o nome fantasia', () => {
    const opt = carrierOptionFromEspelho(transp({ source_id: '1', nome_fantasia: 'Rodonaves' }));
    expect(opt).toEqual({ id: '1', nome: 'Rodonaves', homologada: false });
  });

  it('cai na razao social e depois no cnpj', () => {
    expect(carrierOptionFromEspelho(transp({ source_id: '2' })).nome).toBe('Transportadora X LTDA');
    expect(carrierOptionFromEspelho(transp({ source_id: '3', razao_social: '  ' })).nome).toBe('00.000.000/0001-00');
  });

  it('marca homologada so quando homologado e true', () => {
    expect(carrierOptionFromEspelho(transp({ homologado: true })).homologada).toBe(true);
    expect(carrierOptionFromEspelho(transp({ homologado: null })).homologada).toBe(false);
  });
});

describe('carriersForUf', () => {
  const sp = transp({ source_id: 'sp', nome_fantasia: 'Brasso SP', estados_atendidos: ['SP', 'RJ'] });
  const rj = transp({ source_id: 'rj', nome_fantasia: 'Alfa RJ', estados_atendidos: ['rj'] });
  const nacional = transp({ source_id: 'nac', nome_fantasia: 'Correios', estados_atendidos: null });
  const todas = transp({ source_id: 'todas', nome_fantasia: 'Zulu', estados_atendidos: [] });
  const inativa = transp({ source_id: 'off', nome_fantasia: 'Antiga', estados_atendidos: ['SP'], ativo: false });

  it('filtra pela UF sem diferenciar caixa e mantem as sem lista', () => {
    const nomes = carriersForUf([sp, nacional, todas, inativa], 'sp').map((c) => c.nome);
    expect(nomes).toContain('Brasso SP');
    expect(nomes).toContain('Correios');
    expect(nomes).toContain('Zulu');
    expect(nomes).not.toContain('Alfa RJ');
    expect(nomes).not.toContain('Antiga');
  });

  it('aceita UF com espacos', () => {
    expect(carriersForUf([rj], ' RJ ').map((c) => c.nome)).toEqual(['Alfa RJ']);
  });

  it('devolve lista vazia quando ninguem atende', () => {
    expect(carriersForUf([sp], 'AM')).toEqual([]);
  });

  it('coloca homologadas primeiro e depois ordena por nome', () => {
    const homologa = transp({ source_id: 'h', nome_fantasia: 'Zeta', homologado: true });
    const nomes = carriersForUf([sp, homologa, nacional], 'SP').map((c) => c.nome);
    expect(nomes[0]).toBe('Zeta');
    expect(nomes.slice(1)).toEqual(['Brasso SP', 'Correios']);
  });
});
