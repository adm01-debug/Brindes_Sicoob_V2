import { describe, it, expect, vi, beforeEach } from 'vitest';

const orderMock = vi.fn();
const limitMock = vi.fn();
const eqMock = vi.fn();
const selectMock = vi.fn();

vi.mock('@/lib/supabase-untyped', () => ({
  untypedFrom: () => ({
    select: (...args: unknown[]) => {
      selectMock(...args);
      return {
        order: (...o: unknown[]) => {
          orderMock(...o);
          return { limit: (...l: unknown[]) => limitMock(...l) };
        },
        eq: (...e: unknown[]) => {
          eqMock(...e);
          return { order: () => ({ limit: () => limitMock() }) };
        },
      };
    },
  }),
}));

import {
  supplierFromEspelho,
  fetchSuppliersFromEspelho,
  fetchTransportadorasFromEspelho,
  atendeUf,
} from '@/components/admin/suppliers-manager/suppliers-from-singu';

const linhaBase = {
  source_id: 'empresa-1',
  razao_social: 'ACME BRINDES LTDA',
  nome_fantasia: 'Acme',
  nome_crm: null,
  cnpj: '12345678000199',
  inscricao_estadual: '110042490114',
  website: 'https://acme.com.br',
  status: 'ativo',
  logo_url: null,
  produtos: ['canecas'],
  servicos: [],
  prazo_entrega_medio: 12,
  pedido_minimo: 500,
  forma_pagamento: 'boleto',
  prazo_pagamento: '30 dias',
  api_url: null,
  ativo: true,
};

describe('supplierFromEspelho', () => {
  beforeEach(() => {
    orderMock.mockReset();
    limitMock.mockReset();
  });

  it('mapeia os campos do espelho para o fornecedor da tela', () => {
    const fornecedor = supplierFromEspelho(linhaBase);
    expect(fornecedor.id).toBe('empresa-1');
    expect(fornecedor.name).toBe('ACME BRINDES LTDA');
    expect(fornecedor.trading_name).toBe('Acme');
    expect(fornecedor.cnpj).toBe('12345678000199');
    expect(fornecedor.active).toBe(true);
    expect(fornecedor.delivery_time_days).toBe(12);
    expect(fornecedor.minimum_order_value).toBe(500);
    expect(fornecedor.payment_terms).toBe('30 dias');
    expect(fornecedor.is_product_supplier).toBe(true);
    expect(fornecedor.is_engraving_supplier).toBe(false);
  });

  it('cai no nome fantasia quando nao ha razao social', () => {
    const fornecedor = supplierFromEspelho({ ...linhaBase, razao_social: '  ', nome_crm: 'Acme CRM' });
    expect(fornecedor.name).toBe('Acme');
  });

  it('usa nome_crm quando razao social e fantasia estao vazios', () => {
    const fornecedor = supplierFromEspelho({ ...linhaBase, razao_social: null, nome_fantasia: null, nome_crm: 'Acme CRM' });
    expect(fornecedor.name).toBe('Acme CRM');
  });

  it('marca inativo pelo status da origem mesmo com ativo=true no espelho', () => {
    const fornecedor = supplierFromEspelho({ ...linhaBase, status: 'INATIVO' });
    expect(fornecedor.active).toBe(false);
  });

  it('marca inativo quando a linha foi desativada na sincronizacao', () => {
    const fornecedor = supplierFromEspelho({ ...linhaBase, ativo: false });
    expect(fornecedor.active).toBe(false);
  });

  it('considera fornecedor de produto quando a origem tem api_url', () => {
    const fornecedor = supplierFromEspelho({ ...linhaBase, produtos: null, api_url: 'https://api.acme.com' });
    expect(fornecedor.is_product_supplier).toBe(true);
  });

  it('fallback de pagamento usa forma_pagamento quando nao ha prazo', () => {
    const fornecedor = supplierFromEspelho({ ...linhaBase, prazo_pagamento: null });
    expect(fornecedor.payment_terms).toBe('boleto');
  });
});

describe('fetchSuppliersFromEspelho', () => {
  beforeEach(() => {
    orderMock.mockReset();
    limitMock.mockReset();
  });

  it('devolve ok=true e as linhas do espelho', async () => {
    limitMock.mockResolvedValue({ data: [linhaBase], error: null });
    const resultado = await fetchSuppliersFromEspelho();
    expect(resultado.ok).toBe(true);
    expect(resultado.suppliers).toHaveLength(1);
    expect(resultado.suppliers[0].name).toBe('ACME BRINDES LTDA');
    expect(resultado.nuncaSincronizado).toBe(false);
  });

  it('sinaliza espelho nunca sincronizado quando volta vazio', async () => {
    limitMock.mockResolvedValue({ data: [], error: null });
    const resultado = await fetchSuppliersFromEspelho();
    expect(resultado.ok).toBe(true);
    expect(resultado.nuncaSincronizado).toBe(true);
  });

  it('devolve ok=false com a mensagem quando a leitura falha', async () => {
    limitMock.mockResolvedValue({ data: null, error: { message: 'relation does not exist' } });
    const resultado = await fetchSuppliersFromEspelho();
    expect(resultado.ok).toBe(false);
    expect(resultado.error).toContain('does not exist');
  });
});

describe('fetchTransportadorasFromEspelho', () => {
  it('devolve erro explicito quando o espelho de transportadoras falha', async () => {
    eqMock.mockImplementation(() => ({ order: () => ({ limit: () => Promise.resolve({ data: null, error: { message: 'sem permissao' } }) }) }));
    const resultado = await fetchTransportadorasFromEspelho();
    expect(resultado.ok).toBe(false);
    expect(resultado.transportadoras).toEqual([]);
  });
});

describe('atendeUf', () => {
  it('aceita qualquer UF quando a origem nao informa lista', () => {
    expect(atendeUf({ estados_atendidos: null }, 'SP')).toBe(true);
    expect(atendeUf({ estados_atendidos: [] }, 'RJ')).toBe(true);
  });

  it('compara UF sem diferenciar maiuscula', () => {
    expect(atendeUf({ estados_atendidos: ['sp', 'MG'] }, 'sp')).toBe(true);
    expect(atendeUf({ estados_atendidos: ['BA'] }, 'SP')).toBe(false);
  });
});
