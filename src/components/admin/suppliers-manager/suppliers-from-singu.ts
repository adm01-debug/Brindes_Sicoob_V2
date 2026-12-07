import { untypedFrom } from '@/lib/supabase-untyped';
import type { Supplier } from './types';

/**
 * Fornecedor e transportadora pertencem ao Singu V2. O portal nao le a origem
 * a cada tela: le a copia local `espelho_fornecedores` / `espelho_transportadoras`,
 * alimentada pela edge `sincronizar-cadastros-externos` (cron 04:20).
 * Ver docs/SINCRONIZACAO_ENTRE_SISTEMAS.md.
 */

interface LinhaEspelhoFornecedor {
  source_id: string;
  razao_social: string | null;
  nome_fantasia: string | null;
  nome_crm: string | null;
  cnpj: string | null;
  inscricao_estadual: string | null;
  website: string | null;
  status: string | null;
  logo_url: string | null;
  produtos: string[] | null;
  servicos: string[] | null;
  prazo_entrega_medio: number | null;
  pedido_minimo: number | null;
  forma_pagamento: string | null;
  prazo_pagamento: string | null;
  api_url: string | null;
  ativo: boolean;
}

const STATUS_INATIVO = new Set(['inativo', 'inactive', 'cancelado', 'bloqueado']);

function texto(valor: string | null | undefined): string | null {
  const limpo = (valor ?? '').trim();
  return limpo ? limpo : null;
}

function preenchido(lista: string[] | null): boolean {
  return lista !== null && lista.length > 0;
}

function nomeDaLinha(linha: LinhaEspelhoFornecedor): string {
  return (
    texto(linha.razao_social) ??
    texto(linha.nome_fantasia) ??
    texto(linha.nome_crm) ??
    'Sem nome'
  );
}

function termosDePagamento(linha: LinhaEspelhoFornecedor): string | null {
  return texto(linha.prazo_pagamento) ?? texto(linha.forma_pagamento);
}

export function supplierFromEspelho(linha: LinhaEspelhoFornecedor): Supplier {
  return {
    id: linha.source_id,
    name: nomeDaLinha(linha),
    code: '',
    trading_name: texto(linha.nome_fantasia),
    cnpj: texto(linha.cnpj),
    active: linha.ativo && !STATUS_INATIVO.has((linha.status ?? '').toLowerCase()),
    organization_id: null,
    contact_name: null,
    contact_person: null,
    email: null,
    phone: null,
    phone2: null,
    address: null,
    website: texto(linha.website),
    default_markup_percent: null,
    min_order_value: linha.pedido_minimo,
    minimum_order_value: linha.pedido_minimo,
    delivery_time_days: linha.prazo_entrega_medio,
    payment_terms: termosDePagamento(linha),
    shipping_terms: null,
    priority: null,
    notes: null,
    is_product_supplier: preenchido(linha.produtos) || Boolean(linha.api_url),
    is_engraving_supplier: preenchido(linha.servicos),
    logo_url: texto(linha.logo_url),
    contacts: null,
    inscricao_estadual: texto(linha.inscricao_estadual),
    tax_regime: null,
    state_uf: null,
    instagram: null,
    facebook: null,
    linkedin: null,
  } as Supplier;
}

export interface SinguSuppliersLoad {
  suppliers: Supplier[];
  /** true quando o espelho respondeu; false quando a leitura falhou (nao confundir com "lista vazia"). */
  ok: boolean;
  error?: string;
  /** true quando o espelho esta vazio por nunca ter sido sincronizado. */
  nuncaSincronizado?: boolean;
}

const COLUNAS_FORNECEDOR =
  'source_id,razao_social,nome_fantasia,nome_crm,cnpj,inscricao_estadual,website,status,logo_url,produtos,servicos,prazo_entrega_medio,pedido_minimo,forma_pagamento,prazo_pagamento,api_url,ativo';

/** Le fornecedores do espelho local (copia do Singu V2). */
export async function fetchSuppliersFromEspelho(limit = 500): Promise<SinguSuppliersLoad> {
  const { data, error } = await untypedFrom<LinhaEspelhoFornecedor>('espelho_fornecedores')
    .select(COLUNAS_FORNECEDOR)
    .order('razao_social', { ascending: true })
    .limit(limit);

  if (error) {
    return { suppliers: [], ok: false, error: error.message };
  }

  const linhas = data ?? [];
  return {
    suppliers: linhas.map(supplierFromEspelho),
    ok: true,
    nuncaSincronizado: linhas.length === 0,
  };
}

export interface TransportadoraEspelho {
  source_id: string;
  razao_social: string | null;
  nome_fantasia: string | null;
  cnpj: string | null;
  status: string | null;
  tipo_transporte: string | null;
  estados_atendidos: string[] | null;
  tipo_frete: string | null;
  homologado: boolean | null;
  score_geral: number | null;
  ativo: boolean;
}

const COLUNAS_TRANSPORTADORA =
  'source_id,razao_social,nome_fantasia,cnpj,status,tipo_transporte,estados_atendidos,tipo_frete,homologado,score_geral,ativo';

/** Le transportadoras do espelho local (copia do Singu V2). */
export async function fetchTransportadorasFromEspelho(limit = 500): Promise<{
  transportadoras: TransportadoraEspelho[];
  ok: boolean;
  error?: string;
}> {
  const { data, error } = await untypedFrom<TransportadoraEspelho>('espelho_transportadoras')
    .select(COLUNAS_TRANSPORTADORA)
    .eq('ativo', true)
    .order('razao_social', { ascending: true })
    .limit(limit);

  if (error) {
    return { transportadoras: [], ok: false, error: error.message };
  }
  return { transportadoras: data ?? [], ok: true };
}

/** true quando a transportadora atende a UF informada (sem lista = atende todas). */
export function atendeUf(transportadora: Pick<TransportadoraEspelho, 'estados_atendidos'>, uf: string): boolean {
  const ufs = transportadora.estados_atendidos;
  if (ufs === null || ufs.length === 0) return true;
  const alvo = uf.trim().toUpperCase();
  return ufs.some((u) => u.trim().toUpperCase() === alvo);
}

export interface TarifaEspelho {
  source_id: string;
  nome: string;
  tabela_frete: unknown;
  prazo_por_trecho: unknown;
}

/** Le do espelho as transportadoras com tarifa de frete cadastrada (PLB-09). */
export async function fetchTarifasFromEspelho(limit = 500): Promise<{
  tarifas: TarifaEspelho[];
  ok: boolean;
  error?: string;
}> {
  const { data, error } = await untypedFrom<{
    source_id: string;
    nome_fantasia: string | null;
    razao_social: string | null;
    tabela_frete: unknown;
    prazo_por_trecho: unknown;
  }>('espelho_transportadoras')
    .select('source_id,nome_fantasia,razao_social,tabela_frete,prazo_por_trecho')
    .eq('ativo', true)
    .order('razao_social', { ascending: true })
    .limit(limit);

  if (error) {
    return { tarifas: [], ok: false, error: error.message };
  }
  const linhas: Array<{ source_id: string; nome_fantasia: string | null; razao_social: string | null; tabela_frete: unknown; prazo_por_trecho: unknown }> = data ?? [];
  const tarifas = linhas
    .filter((linha) => linha.tabela_frete !== null)
    .map((linha) => ({
      source_id: linha.source_id,
      nome: (linha.nome_fantasia ?? linha.razao_social ?? '').trim() || 'Transportadora sem nome',
      tabela_frete: linha.tabela_frete,
      prazo_por_trecho: linha.prazo_por_trecho,
    }));
  return { tarifas, ok: true };
}
