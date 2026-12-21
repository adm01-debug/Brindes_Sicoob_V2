/**
 * Varredura da fila local de reenvio do `sync_quote_to_crm` (VAR-158).
 * Separado do botão para o hook do botão caber no limite de linhas do lint.
 */
import { useCallback, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { syncQuoteToCrm } from '@/services/quoteCrmSync';
import { dueCrmSyncEntries, dequeueCrmSync, enqueueCrmSyncFailure } from '@/lib/crmSyncQueue';

/** Frequência com que a aba procura o que já venceu (não é o backoff). */
const QUEUE_POLL_MS = 60_000;

interface UseCrmSyncRetryQueueParams {
  enabled: boolean;
  /** Orçamento aberto na tela; o pai só recarrega quando ele for o reenviado. */
  quoteId: string | undefined;
  onSynced: () => void;
}

export function useCrmSyncRetryQueue({ enabled, quoteId, onSynced }: UseCrmSyncRetryQueueParams) {
  const runningRef = useRef(false);
  const retryDue = useCallback(async () => {
    if (runningRef.current) return;
    const due = dueCrmSyncEntries();
    if (due.length === 0) return;
    runningRef.current = true;
    try {
      for (const entry of due) {
        try {
          await syncQuoteToCrm(entry.quoteId);
          dequeueCrmSync(entry.quoteId);
          toast.success('Orçamento pendente sincronizado com o CRM');
          if (entry.quoteId === quoteId) onSynced();
        } catch {
          enqueueCrmSyncFailure(entry.quoteId);
        }
      }
    } finally {
      runningRef.current = false;
    }
  }, [onSynced, quoteId]);

  useEffect(() => {
    if (!enabled) return;
    void retryDue();
    const timer = window.setInterval(() => void retryDue(), QUEUE_POLL_MS);
    const onOnline = () => void retryDue();
    window.addEventListener('online', onOnline);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', onOnline);
    };
  }, [enabled, retryDue]);
}
