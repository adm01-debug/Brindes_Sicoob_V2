import { supabase } from '@/integrations/supabase/client';

export type CampaignStatus = 'rascunho' | 'ativa' | 'encerrada' | 'cancelada';

export interface SicoobCampaign {
  id: string;
  cooperativa_id: string;
  pa_id: string | null;
  cost_center_id: string | null;
  responsavel_id: string | null;
  nome: string;
  objetivo: string | null;
  publico_alvo: string | null;
  data_evento: string;
  data_limite_recebimento: string | null;
  verba_total: number;
  prazo_preparo_dias: number | null;
  status: CampaignStatus;
  created_at: string;
  updated_at: string;
}

export interface CampaignInput {
  cooperativa_id: string;
  pa_id?: string | null;
  cost_center_id?: string | null;
  responsavel_id?: string | null;
  nome: string;
  objetivo?: string | null;
  publico_alvo?: string | null;
  data_evento: string;
  data_limite_recebimento?: string | null;
  verba_total: number;
  prazo_preparo_dias?: number | null;
  status?: CampaignStatus;
}

const CAMPAIGN_COLUMNS =
  'id, cooperativa_id, pa_id, cost_center_id, responsavel_id, nome, objetivo, publico_alvo, ' +
  'data_evento, data_limite_recebimento, verba_total, prazo_preparo_dias, status, created_at, updated_at';

// A migration de `sicoob_campaigns` e do campo `sicoob_orders.campaign_id` esta
// aplicada em producao desde 11/12 (ledger `supabase_migrations`), mas os tipos
// gerados (`types.ts`) ainda nao foram regerados, entao continuam sem essas
// colunas. Mesmo padrao usado em `useOrderIncidents.ts` (PLB-27): uma fachada
// tipada local, em vez de `as any` espalhado pelo arquivo. Regenerar `types.ts`
// permite apagar esta fachada.
type DbResult<T> = Promise<{ data: T | null; error: { message: string } | null }>;
type CountResult = Promise<{ count: number | null; error: { message: string } | null }>;

interface CampaignsSelectChain {
  order(column: string, options?: { ascending?: boolean }): DbResult<SicoobCampaign[]>;
  eq(column: string, value: string): {
    order(column: string, options?: { ascending?: boolean }): DbResult<SicoobCampaign[]>;
    maybeSingle(): DbResult<SicoobCampaign>;
  };
}

interface CampaignsWriteChain {
  select(columns?: string): { single(): DbResult<SicoobCampaign> };
}

interface CampaignsDb {
  from(table: 'sicoob_campaigns'): {
    select(columns?: string): CampaignsSelectChain;
    insert(input: Record<string, unknown>): CampaignsWriteChain;
    update(input: Record<string, unknown>): { eq(column: string, value: string): CampaignsWriteChain };
    delete(): { eq(column: string, value: string): DbResult<null> };
  };
  from(table: 'sicoob_orders'): {
    select(columns: string, options: { count: 'exact'; head: true }): {
      eq(column: string, value: string): CountResult;
    };
  };
}

const db = supabase as unknown as CampaignsDb;

function unwrap<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  if (result.data === null) throw new Error('Campanha nao encontrada.');
  return result.data;
}

export const campaignService = {
  async list(cooperativaId?: string | null): Promise<SicoobCampaign[]> {
    const query = db.from('sicoob_campaigns').select(CAMPAIGN_COLUMNS);
    const { data, error } = cooperativaId
      ? await query.eq('cooperativa_id', cooperativaId).order('data_evento', { ascending: false })
      : await query.order('data_evento', { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  },

  async get(id: string): Promise<SicoobCampaign | null> {
    const { data, error } = await db
      .from('sicoob_campaigns')
      .select(CAMPAIGN_COLUMNS)
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ?? null;
  },

  async create(input: CampaignInput): Promise<SicoobCampaign> {
    const result = await db
      .from('sicoob_campaigns')
      .insert({ ...input, status: input.status ?? 'rascunho' })
      .select(CAMPAIGN_COLUMNS)
      .single();
    return unwrap(result);
  },

  async update(id: string, input: Partial<CampaignInput>): Promise<SicoobCampaign> {
    const result = await db
      .from('sicoob_campaigns')
      .update(input)
      .eq('id', id)
      .select(CAMPAIGN_COLUMNS)
      .single();
    return unwrap(result);
  },

  async remove(id: string): Promise<void> {
    const { error } = await db.from('sicoob_campaigns').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  /** Quantos pedidos ja nasceram vinculados a esta campanha (para alerta de remocao). */
  async countLinkedOrders(id: string): Promise<number> {
    const { count, error } = await db
      .from('sicoob_orders')
      .select('id', { count: 'exact', head: true })
      .eq('campaign_id', id);
    if (error) throw new Error(error.message);
    return count ?? 0;
  },
};