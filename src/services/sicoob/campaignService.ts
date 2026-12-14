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

// `sicoob_campaigns`, `sicoob_orders.campaign_id` e `quotes.campaign_id` ja estao
// aplicados em producao (ledger `20261211080000` e `20261213030000`, conferido em
// 14/12/2026), mas `types.ts` ainda nao foi regerado e nao conhece essas colunas.
// Mesmo padrao usado em `useOrderIncidents.ts` (PLB-27): uma fachada tipada local,
// em vez de `as any` espalhado pelo arquivo. Regenerar `types.ts` permite apagar
// esta fachada.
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

// --- Orcamentos vinculados (SIC-031) -------------------------------------
// `quotes.campaign_id` vem da migration `20261216200000`. O orcamento nasce
// antes do pedido, entao a verba da campanha precisa alcancar a proposta.

export interface CampaignQuoteLink {
  id: string;
  quote_number: string | null;
  client_id: string | null;
  status: string | null;
  total: number | null;
  created_at: string | null;
  campaign_id: string | null;
}

const QUOTE_LINK_COLUMNS = 'id, quote_number, client_id, status, total, created_at, campaign_id';

interface QuotesQueryChain {
  eq(column: string, value: string): QuotesQueryChain;
  is(column: string, value: null): QuotesQueryChain;
  not(column: string, operator: 'is', value: null): QuotesQueryChain;
  order(column: string, options?: { ascending?: boolean }): QuotesQueryChain;
  limit(count: number): DbResult<CampaignQuoteLink[]>;
}

interface QuotesDb {
  from(table: 'quotes'): {
    select(columns: string): QuotesQueryChain;
    update(input: Record<string, unknown>): {
      eq(column: string, value: string): DbResult<null>;
    };
  };
}

const db = supabase as unknown as CampaignsDb & QuotesDb;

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

  /** Orcamentos que apontam para esta campanha, do mais recente para o mais antigo. */
  async listLinkedQuotes(campaignId: string): Promise<CampaignQuoteLink[]> {
    const { data, error } = await db
      // rls-allow: tela administrativa de campanhas; a RLS de quotes aplica papel e organizacao
      .from('quotes')
      .select(QUOTE_LINK_COLUMNS)
      .eq('campaign_id', campaignId)
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return data ?? [];
  },

  /** Contagem por campanha em uma unica consulta (evita N+1 na tabela). */
  async countQuotesByCampaign(): Promise<Record<string, number>> {
    const { data, error } = await db
      // rls-allow: contagem da tela administrativa de campanhas; a RLS de quotes filtra
      .from('quotes')
      .select(QUOTE_LINK_COLUMNS)
      .not('campaign_id', 'is', null)
      .limit(5000);
    if (error) throw new Error(error.message);
    return (data ?? []).reduce<Record<string, number>>((acc, row) => {
      if (row.campaign_id) acc[row.campaign_id] = (acc[row.campaign_id] ?? 0) + 1;
      return acc;
    }, {});
  },

  /** Orcamentos ainda sem campanha, para alimentar o seletor de vinculo. */
  async listUnlinkedQuotes(limit = 200): Promise<CampaignQuoteLink[]> {
    const { data, error } = await db
      // rls-allow: seletor de vinculo da tela administrativa; a RLS de quotes filtra
      .from('quotes')
      .select(QUOTE_LINK_COLUMNS)
      .is('campaign_id', null)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw new Error(error.message);
    return data ?? [];
  },

  async linkQuote(quoteId: string, campaignId: string): Promise<void> {
    const { error } = await db
      // rls-allow: vinculo de orcamento pela tela administrativa; a RLS de quotes valida o alvo
      .from('quotes')
      .update({ campaign_id: campaignId })
      .eq('id', quoteId);
    if (error) throw new Error(error.message);
  },

  async unlinkQuote(quoteId: string): Promise<void> {
    // rls-allow: desvinculo pela tela administrativa; a RLS de quotes valida o alvo
    const { error } = await db.from('quotes').update({ campaign_id: null }).eq('id', quoteId);
    if (error) throw new Error(error.message);
  },
};