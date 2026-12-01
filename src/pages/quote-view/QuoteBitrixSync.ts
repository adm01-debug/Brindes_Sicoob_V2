/**
 * Marca o orçamento como enviado e dispara a notificação ao cliente.
 * Até 28/11/2026 este fluxo chamava o Bitrix24 (upload de PDF + sync-quote-bitrix);
 * removido no desligamento do Bitrix (docs/audits/AUDITORIA_10_10_2026-11-28.md, seção 8).
 */
import type { Quote } from '@/hooks/quotes/useQuotes';
import { updateQuoteStatusAtomically } from '@/services/quoteStatusTransition';
import { toast } from 'sonner';
import { sendTransactionalEmail } from '@/hooks/useTransactionalEmail';

interface SendQuoteParams {
  quote: Quote;
  logQuoteHistory: (
    quoteId: string,
    action: string,
    description: string,
    meta?: Record<string, unknown>,
  ) => Promise<void>;
}

function requireQuoteId(quote: Quote) {
  if (quote.id) return quote.id;
  toast.error('Orçamento sem ID', {
    description: 'Não é possível enviar um orçamento ainda não salvo.',
  });
  return null;
}

async function markQuoteAsSent(quote: Quote, quoteId: string) {
  if (quote.status === 'sent') return;
  await updateQuoteStatusAtomically(quoteId, 'sent', 'Orçamento enviado ao cliente');
}

export async function sendQuoteToClient({
  quote,
  logQuoteHistory,
}: SendQuoteParams): Promise<{ success: boolean; updatedQuote?: Partial<Quote> }> {
  const quoteId = requireQuoteId(quote);
  if (!quoteId) return { success: false };
  await markQuoteAsSent(quote, quoteId);
  await logQuoteHistory(quoteId, 'sync_success', 'Orçamento enviado ao cliente');
  toast.success('Orçamento enviado ao cliente!');
  // O servidor resolve destinatário e o link público (/proposta/:token) do orçamento.
  void sendTransactionalEmail({ event_type: 'quote_sent', quote_id: quoteId });
  return { success: true, updatedQuote: { status: 'sent' } };
}
