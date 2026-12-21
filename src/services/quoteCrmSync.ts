/**
 * Sincronização do orçamento com o CRM nativo (`sync_quote_to_crm`).
 *
 * Toda decisão fica no servidor: posse/escopo do vendedor, status do orçamento, montagem dos
 * itens e da trilha. O negócio é único por orçamento (idempotente), então reenviar é seguro.
 * Substituiu a edge `sync-quote-bitrix` (Bitrix24) — ver
 * `supabase/migrations/20261221120000_plc42_crm_nativo_substitui_bitrix24.sql`.
 */
import { supabase } from '@/integrations/supabase/client';

/** Espelha os status aceitos por `sync_quote_to_crm`. */
const CRM_SYNC_ELIGIBLE_STATUSES: readonly string[] = ['sent', 'viewed', 'approved', 'approved_singular'];

export function isQuoteEligibleForCrmSync(status: string | null | undefined): boolean {
  return !!status && CRM_SYNC_ELIGIBLE_STATUSES.includes(status);
}

export class QuoteCrmSyncError extends Error {
  constructor(message: string, readonly code: string | null = null, readonly status: number | null = null) {
    super(message);
    this.name = 'QuoteCrmSyncError';
  }
}

export interface QuoteCrmSyncResult {
  deal_id: string;
  created: boolean;
}

/** Mensagem padrão por código de erro da RPC `sync_quote_to_crm`. */
const FALLBACK_BY_CODE: Record<string, string> = {
  P0002: 'Orçamento não encontrado.',
  '42501': 'Você não tem permissão para sincronizar este orçamento com o CRM.',
  P0001: 'Sincronize apenas orçamentos enviados ou aprovados.',
  '22023': 'Sincronize apenas orçamentos enviados ou aprovados.',
};

/** Traduz o erro da RPC nas mensagens que o vendedor vê. */
function readRpcFailure(error: { code?: string | null; message?: string | null }): QuoteCrmSyncError {
  const message = (error.message ?? '').trim();
  const code = error.code ?? null;
  if (/permission denied for (function|table)/i.test(message)) {
    return new QuoteCrmSyncError('Faça login novamente para sincronizar o orçamento com o CRM.', code);
  }
  const fallback = (code && FALLBACK_BY_CODE[code]) || 'Não foi possível sincronizar este orçamento com o CRM.';
  return new QuoteCrmSyncError(message || fallback, code);
}

export async function syncQuoteToCrm(quoteId: string): Promise<QuoteCrmSyncResult> {
  const { data, error } = await supabase.rpc('sync_quote_to_crm', { p_quote_id: quoteId });
  if (error) throw readRpcFailure(error);
  const result = data as Partial<QuoteCrmSyncResult> | null;
  if (!result || typeof result.deal_id !== 'string') {
    throw new QuoteCrmSyncError('O CRM não confirmou a sincronização.');
  }
  return { deal_id: result.deal_id, created: result.created === true };
}