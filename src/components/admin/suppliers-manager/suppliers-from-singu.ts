import { invokeCrmBatch } from '@/lib/crm-db';
import type { Supplier } from './types';

/**
 * O Singu V2 e o dono do cadastro de fornecedor (empresa + extensao `suppliers`)
 * e de transportadora (empresa + `carriers`). O portal so le.
 * Ver docs/SINCRONIZACAO_ENTRE_SISTEMAS.md.
 */

interface SinguCompany {
  id: string;
  razao_social: string | null;
  nome_fantasia: string | null;
  nome_crm: string | null;
  cnpj: string | null;
  inscricao_estadual: string | null;
  website: string | null;
  status: string | null;
  logo_url: string | null;
  notes: string | null;
  deleted_at: string | null;
}

interface SinguSupplier {
  id: string;
  company_id: string;
  produtos: string[] | null;
  servicos: string[] | null;
  prazo_entrega_medio: number | null;
  pedido_minimo: number | null;
  forma_pagamento: string | null;
  prazo_pagamento: string | null;
  api_url: string | null;
}

const COMPANY_SELECT =
  'id,razao_social,nome_fantasia,nome_crm,cnpj,inscricao_estadual,website,status,logo_url,notes,deleted_at';
const SUPPLIER_SELECT =
  'id,company_id,produtos,servicos,prazo_entrega_medio,pedido_minimo,forma_pagamento,prazo_pagamento,api_url';

const STATUS_INATIVO = new Set(['inativo', 'inactive', 'cancelado', 'bloqueado']);

function texto(valor: string | null | undefined): string | null {
  const limpo = (valor ?? '').trim();
  return limpo ? limpo : null;
}

function nomeDaEmpresa(company: SinguCompany): string {
  return (
    texto(company.razao_social) ??
    texto(company.nome_fantasia) ??
    texto(company.nome_crm) ??
    'Sem nome'
  );
}

function termosDePagamento(extra: SinguSupplier | undefined): string | null {
  return texto(extra?.prazo_pagamento) ?? texto(extra?.forma_pagamento);
}

function preenchido(lista: string[] | null | undefined): boolean {
  return lista !== null && lista !== undefined && lista.length > 0;
}

function ehFornecedorDeProduto(extra: SinguSupplier | undefined): boolean {
  const doCatalogo = preenchido(extra?.produtos);
  return doCatalogo || Boolean(extra?.api_url);
}

function ehAtiva(status: string | null): boolean {
  const bruto = status === null ? '' : status.toLowerCase();
  return !STATUS_INATIVO.has(bruto);
}

function idDoFornecedor(company: SinguCompany, extra: SinguSupplier | undefined): string {
  return extra === undefined ? company.id : extra.id;
}

export function supplierFromSingu(company: SinguCompany, extra: SinguSupplier | undefined): Supplier {
  return {
    id: idDoFornecedor(company, extra),
    name: nomeDaEmpresa(company),
    code: '',
    trading_name: texto(company.nome_fantasia),
    cnpj: texto(company.cnpj),
    active: ehAtiva(company.status),
    organization_id: null,
    contact_name: null,
    contact_person: null,
    email: null,
    phone: null,
    phone2: null,
    address: null,
    website: texto(company.website),
    default_markup_percent: null,
    min_order_value: extra?.pedido_minimo ?? null,
    minimum_order_value: extra?.pedido_minimo ?? null,
    delivery_time_days: extra?.prazo_entrega_medio ?? null,
    payment_terms: termosDePagamento(extra),
    shipping_terms: null,
    priority: null,
    notes: texto(company.notes),
    is_product_supplier: ehFornecedorDeProduto(extra),
    is_engraving_supplier: preenchido(extra?.servicos),
    logo_url: texto(company.logo_url),
    contacts: null,
    inscricao_estadual: texto(company.inscricao_estadual),
    tax_regime: null,
    state_uf: null,
    instagram: null,
    facebook: null,
    linkedin: null,
  } as Supplier;
}

export interface SinguSuppliersLoad {
  suppliers: Supplier[];
  /** true quando o Singu respondeu; false quando a ponte falhou (nao confundir com "lista vazia"). */
  ok: boolean;
  error?: string;
}

function indexarExtras(extras: SinguSupplier[] | undefined): Map<string, SinguSupplier> {
  const porEmpresa = new Map<string, SinguSupplier>();
  for (const item of extras ?? []) {
    if (item?.company_id) porEmpresa.set(item.company_id, item);
  }
  return porEmpresa;
}

function erroDoExtra(okExtra: boolean | undefined): string | undefined {
  return okExtra === false ? 'Complemento de fornecedor indisponivel no Singu' : undefined;
}

type BatchItem = Awaited<ReturnType<typeof invokeCrmBatch>>[number] | undefined;

function registrosDoExtra(item: BatchItem): SinguSupplier[] | undefined {
  if (item?.success !== true) return undefined;
  return item.data?.records as SinguSupplier[] | undefined;
}

function empresasDoResultado(item: BatchItem): SinguCompany[] {
  if (item?.success !== true) return [];
  const registros = (item.data?.records ?? []) as SinguCompany[];
  return registros.filter((c) => c.deleted_at === null);
}

/** Le fornecedores ativos do Singu V2 (empresa + extensao suppliers). */
export async function fetchSuppliersFromSingu(limit = 200): Promise<SinguSuppliersLoad> {
  const [empresas, extras] = await invokeCrmBatch([
    {
      table: 'companies',
      select: COMPANY_SELECT,
      filters: { is_supplier: true, deleted_at: null },
      orderBy: { column: 'razao_social', ascending: true },
      limit,
    },
    { table: 'suppliers', select: SUPPLIER_SELECT, limit: 5000 },
  ]);

  if (empresas?.success !== true) {
    return { suppliers: [], ok: false, error: empresas?.error ?? 'Singu indisponivel' };
  }

  const porEmpresa = indexarExtras(registrosDoExtra(extras));
  const validas = empresasDoResultado(empresas);

  return {
    suppliers: validas.map((c) => supplierFromSingu(c, porEmpresa.get(c.id))),
    ok: true,
    error: erroDoExtra(extras?.success),
  };
}