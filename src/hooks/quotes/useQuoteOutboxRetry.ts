/**
 * Reenvio da caixa de saída de orçamentos criados sem conexão (QA-29).
 *
 * Mesmo desenho do `useCrmSyncRetryQueue`: varredura periódica, gatilho no
 * evento `online` e reenvio usando a chave de idempotência original. Quando a
 * criação é confirmada, a entrada sai da fila e o pai é avisado para atualizar
 * a lista.
 */
import { useCallback, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { QuoteService } from '@/services/QuoteService';
import {
  dueQuoteOutboxEntries,
  registerQuoteOutboxFailure,
  removeFromQuoteOutbox,
} from '@/lib/quoteOutbox';
import { createClientLogger } from '@/lib/telemetry/structuredLogger';

const log = createClientLogger('quote-outbox');

/** Frequência com que a aba procura o que já venceu (não é o backoff). */
const OUTBOX_POLL_MS = 60_000;

interface UseQuoteOutboxRetryParams {
  enabled: boolean;
  userId: string | undefined;
  orgId: string | null;
  onCreated: () => void;
}

/** Reenvia as entradas vencidas e devolve quantas foram confirmadas. */
async function enviarVencidos(userId: string, orgId: string | null): Promise<number> {
  let enviados = 0;
  for (const entry of dueQuoteOutboxEntries(userId)) {
    try {
      await QuoteService.create({
        quote: entry.quote,
        items: entry.items,
        userId: entry.userId,
        orgId: entry.orgId ?? orgId,
        idempotencyKey: entry.idempotencyKey,
      });
      removeFromQuoteOutbox(entry.idempotencyKey);
      enviados += 1;
    } catch (error) {
      registerQuoteOutboxFailure(entry.idempotencyKey, error);
      log.warn('reenvio da caixa de saida falhou', {
        idempotencyKey: entry.idempotencyKey,
        tentativa: entry.attempts + 1,
        erro: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return enviados;
}

export function useQuoteOutboxRetry({ enabled, userId, orgId, onCreated }: UseQuoteOutboxRetryParams) {
  const runningRef = useRef(false);

  const retryDue = useCallback(async () => {
    if (runningRef.current || !userId) return;
    if (dueQuoteOutboxEntries(userId).length === 0) return;
    runningRef.current = true;
    let enviados = 0;
    try {
      enviados = await enviarVencidos(userId, orgId);
    } finally {
      runningRef.current = false;
    }
    if (enviados === 0) return;
    toast.success(
      enviados === 1
        ? 'Orçamento feito sem conexão foi enviado'
        : `${enviados} orçamentos feitos sem conexão foram enviados`,
    );
    onCreated();
  }, [onCreated, orgId, userId]);

  useEffect(() => {
    if (!enabled) return;
    void retryDue();
    const timer = window.setInterval(() => void retryDue(), OUTBOX_POLL_MS);
    const onOnline = () => void retryDue();
    window.addEventListener('online', onOnline);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', onOnline);
    };
  }, [enabled, retryDue]);

  return { retryDue };
}
