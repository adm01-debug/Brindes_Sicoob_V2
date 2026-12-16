import { useCallback, useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  fetchQuoteCrmSyncEnabled,
  isQuoteEligibleForCrmSync,
  syncQuoteToCrm,
} from '@/services/quoteCrmSync';
import {
  MAX_CRM_SYNC_ATTEMPTS,
  crmSyncRetryDelay,
  dueCrmSyncEntries,
  dequeueCrmSync,
  enqueueCrmSyncFailure,
} from '@/lib/crmSyncQueue';

/**
 * Intervalo de varredura da fila local. Não é o intervalo entre tentativas: é
 * só a frequência com que a aba aberta procura o que já venceu.
 */
const QUEUE_POLL_MS = 60_000;

interface UseQuoteCrmSyncParams {
  quoteId: string | undefined;
  status: string | null | undefined;
  /** Chamado após o CRM confirmar, para recarregar o orçamento (bitrix_quote_id, synced_at). */
  onSynced: () => void;
}

/**
 * Botão "Sincronizar com CRM" do orçamento. Só aparece com orçamento enviado/aprovado e a
 * integração configurada no servidor; com a integração desligada nada é mostrado.
 */
export function useQuoteCrmSync({ quoteId, status, onSynced }: UseQuoteCrmSyncParams) {
  const eligible = !!quoteId && isQuoteEligibleForCrmSync(status);
  const probe = useQuery({
    queryKey: ['quote-crm-sync-enabled'],
    queryFn: fetchQuoteCrmSyncEnabled,
    enabled: eligible,
    staleTime: 5 * 60_000,
    retry: false,
  });
  const mutation = useMutation({
    mutationFn: (id: string) => syncQuoteToCrm(id),
    onSuccess: (_data, id) => {
      dequeueCrmSync(id);
      toast.success('Orçamento sincronizado com o CRM');
      onSynced();
    },
    // Falha do CRM enfileira o orçamento para reenvio automático em vez de
    // perder o vínculo: o servidor é idempotente pelo código do orçamento.
    onError: (error: Error, id) => {
      const entry = enqueueCrmSyncFailure(id).find((item) => item.quoteId === id);
      if (entry && entry.attempts >= MAX_CRM_SYNC_ATTEMPTS) {
        dequeueCrmSync(id);
        toast.error('Sincronização com o CRM falhou definitivamente', {
          description: `${error.message} Peça ao administrador para reenviar este orçamento.`,
        });
        return;
      }
      const espera = entry ? Math.max(1, Math.round(crmSyncRetryDelay(entry) / 60_000)) : 1;
      toast.warning('CRM indisponível — reenvio agendado', {
        description: `${error.message} Nova tentativa automática em ${espera} min.`,
      });
    },
  });

  const queryClient = useQueryClient();
  const retryingRef = useRef(false);
  const retryDue = useCallback(async () => {
    if (retryingRef.current) return;
    const due = dueCrmSyncEntries();
    // Sem a integração ligada no servidor não há o que reenviar.
    if (due.length === 0 || queryClient.getQueryData(['quote-crm-sync-enabled']) !== true) return;
    retryingRef.current = true;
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
      retryingRef.current = false;
    }
  }, [onSynced, queryClient, quoteId]);

  useEffect(() => {
    if (!eligible) return;
    void retryDue();
    const timer = window.setInterval(() => void retryDue(), QUEUE_POLL_MS);
    const onOnline = () => void retryDue();
    window.addEventListener('online', onOnline);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', onOnline);
    };
  }, [eligible, retryDue]);

  return {
    canSyncCrm: eligible && probe.data === true,
    isSyncingCrm: mutation.isPending,
    handleSyncCrm: () => {
      if (quoteId && !mutation.isPending) mutation.mutate(quoteId);
    },
  };
}
