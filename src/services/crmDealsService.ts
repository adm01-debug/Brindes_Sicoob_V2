/**
 * Negócios do CRM nativo (`crm_deals`) — substitui a edge `bitrix-sync`.
 * A criação automática a partir do orçamento passa pela RPC `sync_quote_to_crm`.
 */
import { supabase } from '@/integrations/supabase/client';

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
  'id, quote_id, title, company_name, value, currency, stage, close_date, comments, seller_email, seller_color, products, created_at, updated_at';

export async function listCrmDeals(limit = 50): Promise<CrmDeal[]> {
  const { data, error } = await supabase
    .from('crm_deals')
    .select(SELECTED_COLUMNS)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as CrmDeal[];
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