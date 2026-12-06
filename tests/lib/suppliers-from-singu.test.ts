import { describe, expect, it, vi, beforeEach } from 'vitest';

const invokeCrmBatch = vi.fn();

vi.mock('@/lib/crm-db', () => ({ invokeCrmBatch: (...args: unknown[]) => invokeCrmBatch(...args) }));

const { fetchSuppliersFromSingu, supplierFromSingu } = await import(
  '@/components/admin/suppliers-manager/suppliers-from-singu'
);

const empresa = {
  id: 'c1',
  razao_social: 'Acme Brindes LTDA',
  nome_fantasia: 'Acme',
  nome_crm: 'Acme CRM',
  cnpj: '12.345.678/0001-90',
  inscricao_estadual: '110',
  website: 'https://acme.com',
  ramo_atividade: 'Brindes',
  status: 'ativo',
  logo_url: null,
  notes: null,
  deleted_at: null,
};

const complemento = {
  id: 's1',
  company_id: 'c1',
  produtos: ['caneca', 'camiseta'],
  servicos: [],
  prazo_entrega_medio: 12,
  pedido_minimo: 50,
  prazo_pagamento: '30 dias',
  forma_pagamento: null,
  api_url: null,
  categoria: null,
  tipo_fornecedor: null,
  perfil_preco: null,
  tem_integracao: false,
  homologado: true,
};

function resposta(records: unknown[]) {
  return { success: true, data: { records, count: records.length } };
}

beforeEach(() => invokeCrmBatch.mockReset());

describe('supplierFromSingu', () => {
  it('usa a razao social como nome e preserva o complemento do Singu', () => {
    const s = supplierFromSingu(empresa as never, complemento as never);
    expect(s.name).toBe('Acme Brindes LTDA');
    expect(s.trading_name).toBe('Acme');
    expect(s.cnpj).toBe('12.345.678/0001-90');
    expect(s.delivery_time_days).toBe(12);
    expect(s.min_order_value).toBe(50);
    expect(s.payment_terms).toBe('30 dias');
    expect(s.is_product_supplier).toBe(true);
    expect(s.is_engraving_supplier).toBe(false);
  });

  it('cai para o nome fantasia quando nao ha razao social', () => {
    const s = supplierFromSingu({ ...empresa, razao_social: '  ' } as never, undefined);
    expect(s.name).toBe('Acme');
    expect(s.id).toBe('c1');
  });

  it('marca inativo quando o status do Singu indica inatividade', () => {
    const s = supplierFromSingu({ ...empresa, status: 'INATIVO' } as never, undefined);
    expect(s.active).toBe(false);
  });
});

describe('fetchSuppliersFromSingu', () => {
  it('junta empresa e fornecedor pelo company_id', async () => {
    invokeCrmBatch.mockResolvedValue([resposta([empresa]), resposta([complemento])]);
    const r = await fetchSuppliersFromSingu();
    expect(r.ok).toBe(true);
    expect(r.suppliers).toHaveLength(1);
    expect(r.suppliers[0].delivery_time_days).toBe(12);
  });

  it('sinaliza falha da ponte em vez de devolver lista vazia silenciosa', async () => {
    invokeCrmBatch.mockResolvedValue([{ success: false, error: 'bridge off' }, resposta([])]);
    const r = await fetchSuppliersFromSingu();
    expect(r.ok).toBe(false);
    expect(r.error).toBe('bridge off');
    expect(r.suppliers).toEqual([]);
  });

  it('descarta empresa excluida no Singu', async () => {
    const excluida = { ...empresa, id: 'c2', deleted_at: '2026-01-01' };
    invokeCrmBatch.mockResolvedValue([resposta([empresa, excluida]), resposta([])]);
    const r = await fetchSuppliersFromSingu();
    expect(r.suppliers.map((s) => s.id)).toEqual(['c1']);
  });
});
