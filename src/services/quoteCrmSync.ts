/**
 * Sincronização do orçamento com o CRM (Bitrix24, via n8n) pela edge `sync-quote-bitrix`.
 *
 * Toda decisão fica no servidor: posse/escopo do vendedor, status do orçamento, IDs do CRM
 * e do catálogo (nunca vêm do navegador) e limite de tentativas. O n8n cria ou atualiza
 * pelo código do orçamento, então reenviar é seguro.
 */
import { supabase } from '@/integrations/supabase/client';

/** Espelha CRM_SYNC_ELIGIBLE_STATUSES da edge (supabase/functions/sync-quote-bitrix/sync-rules.ts). */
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

interface EdgeFailureBody {
  error?: unknown;
  code?: unknown;
}

async function readEdgeFailure(error: unknown): Promise<QuoteCrmSyncError> {
  const context = (error as { context?: unknown } | null)?.context;
  if (context instanceof Response) {
    try {
      const body = (await context.json()) as EdgeFailureBody;
      const message = typeof body.error === 'string' && body.error ? body.error : null;
      if (message) return new QuoteCrmSyncError(message, typeof body.code === 'string' ? body.code : null, context.status);
    } catch {
      // corpo ilegível: cai na mensagem genérica abaixo
    }
    return new QuoteCrmSyncError('Não foi possível sincronizar este orçamento com o CRM.', null, context.status);
  }
  return new QuoteCrmSyncError('Não foi possível falar com o servidor. Tente novamente.');
}

/** A integração está configurada no servidor (URL do n8n)? Não toca no CRM. */
export async function fetchQuoteCrmSyncEnabled(): Promise<boolean> {
  const { data, error } = await supabase.functions.invoke('sync-quote-bitrix', { body: { action: 'status' } });
  if (error) throw await readEdgeFailure(error);
  return (data as { enabled?: unknown } | null)?.enabled === true;
}

export async function syncQuoteToCrm(quoteId: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke('sync-quote-bitrix', { body: { quoteId } });
  if (error) throw await readEdgeFailure(error);
  if ((data as { success?: unknown } | null)?.success !== true) {
    throw new QuoteCrmSyncError('O CRM não confirmou a sincronização.');
  }
}
