/**
 * Negócios do CRM nativo (`crm_deals`) — substitui a edge `bitrix-sync`.
 * A criação automática a partir do orçamento passa pela RPC `sync_quote_to_crm`.
 */
import { supabase } from '@/integrations/supabase/client';
import { CAMPOS_PESSOAIS, registrarAcessoDadoPessoal } from '@/services/lgpdAuditoriaService';

export const CRM_DEALS_QUERY_KEY = ['crm-deals'] as const;

export const CRM_DEAL_STAGES = [
  { value: 'novo', label: 'Novo' },
  { value: 'em_negociacao', label: 'Em negociação' },
  { value: 'proposta_enviada', label: 'Proposta enviada' },
  { value: 'ganho', label: 'Ganho' },
  { value: 'perdido', label: 'Perdido' },
] as const;

export type CrmDealStage = (typeof CRM_DEAL_STAGES)[number]['value'];

export function crmDealStageLabel(stage: string): string {
  return CRM_DEAL_STAGES.find((option) => option.value === stage)?.label ?? stage;
}

export interface CrmDeal {
  id: string;
  quote_id: string | null;
  title: string;
  company_name: string | null;
  value: number;
  currency: string;
  stage: string;
  close_date: string | null;
  comments: string | null;
  seller_email: string | null;
  seller_color: string | null;
  products: Array<{ product_name?: string | null; quantity?: number | null }>;
  /** EDG-13: origem externa do negócio (ex.: `bitrix`), nula quando nasceu aqui. */
  source_system?: string | null;
  external_id?: string | null;
  last_event_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CrmDealUpsert {
  title: string;
  value: number;
  currency: string;
  stage: string;
  close_date: string | null;
  company_name: string | null;
  comments: string | null;
}

const SELECTED_COLUMNS =
  'id, quote_id, title, company_name, value, currency, stage, close_date, comments, seller_email, seller_color, products, source_system, external_id, last_event_at, created_at, updated_at';

/** Tamanho de cada página lida do PostgREST (o teto do próprio Supabase é 1.000 linhas por resposta). */
export const CRM_DEALS_PAGE_SIZE = 500;
/** Limite de linhas reunidas antes de falhar explicitamente, em vez de exibir uma lista truncada em silêncio. */
export const CRM_DEALS_MAX_ROWS = 10_000;

/**
 * Lista os negócios do CRM nativo percorrendo todas as páginas, ordenados de forma estável
 * (`created_at desc, id desc`). Antes devolvia no máximo 50 linhas e sumia com o resto da base.
 */
export async function listCrmDeals(pageSize = CRM_DEALS_PAGE_SIZE): Promise<CrmDeal[]> {
  const size = Math.min(Math.max(Math.trunc(pageSize), 1), 1000);
  const deals: CrmDeal[] = [];
  for (let from = 0; ; from += size) {
    if (deals.length >= CRM_DEALS_MAX_ROWS) {
      throw new Error(`A lista de negócios do CRM excede ${CRM_DEALS_MAX_ROWS} registros e não pode ser exibida completa.`);
    }
    const { data, error } = await supabase
      .from('crm_deals')
      .select(SELECTED_COLUMNS)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + size - 1);
    if (error) throw new Error(error.message);
    const page = (data ?? []) as unknown as CrmDeal[];
    deals.push(...page);
    if (page.length < size) {
      // DB-26: a lista carrega nome da empresa, e-mail do vendedor e comentarios
      // livres — dado pessoal. O acesso fica registrado mesmo quando a lista vem vazia.
      await registrarAcessoDadoPessoal({
        recurso: 'crm_deals',
        campos: [...CAMPOS_PESSOAIS.crm_deals],
      });
      return deals;
    }
  }
}

export async function createCrmDeal(payload: CrmDealUpsert): Promise<{ id: string }> {
  const { data: session } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from('crm_deals')
    .insert({ ...payload, created_by: session.user?.id ?? null })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  return data as { id: string };
}

export async function updateCrmDeal(id: string, payload: CrmDealUpsert): Promise<void> {
  const { error } = await supabase.from('crm_deals').update(payload).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteCrmDeal(id: string): Promise<void> {
  const { error } = await supabase.from('crm_deals').delete().eq('id', id);
  if (error) throw new Error(error.message);
}
/** EDG-13: evento externo que formou ou alterou um negócio do CRM nativo. */
export interface CrmDealEvent {
  id: string;
  deal_id: string;
  source_system: string;
  event_type: string;
  external_id: string | null;
  action: 'criou' | 'atualizou' | 'sem_mudanca';
  inbound_event_id: string | null;
  created_at: string;
}

export const CRM_DEAL_EVENTS_PAGE_SIZE = 100;

/**
 * Histórico de eventos externos de um negócio, do mais recente para o mais antigo.
 * Serve para o operador ver de onde o negócio veio e o que mudou fora do sistema.
 */
export async function listCrmDealEvents(dealId: string, limit = CRM_DEAL_EVENTS_PAGE_SIZE): Promise<CrmDealEvent[]> {
  const { data, error } = await supabase
    .from('crm_deal_events' as never)
    .select('id, deal_id, source_system, event_type, external_id, action, inbound_event_id, created_at')
    .eq('deal_id', dealId)
    .order('created_at', { ascending: false })
    .limit(Math.min(Math.max(1, limit), CRM_DEAL_EVENTS_PAGE_SIZE));
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as CrmDealEvent[];
}

/** Ação do evento em texto legível para a interface. */
export function crmDealEventActionLabel(action: string): string {
  if (action === 'criou') return 'Criou o negócio';
  if (action === 'atualizou') return 'Atualizou o negócio';
  if (action === 'sem_mudanca') return 'Sem mudança';
  return action;
}
