import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  fetchQuoteCrmSyncEnabled,
  isQuoteEligibleForCrmSync,
  syncQuoteToCrm,
} from '@/services/quoteCrmSync';
import { MAX_CRM_SYNC_ATTEMPTS, crmSyncRetryDelay, dequeueCrmSync, enqueueCrmSyncFailure } from '@/lib/crmSyncQueue';
import { useCrmSyncRetryQueue } from './useCrmSyncRetryQueue';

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

  useCrmSyncRetryQueue({ enabled: eligible && probe.data === true, quoteId, onSynced });

  return {
    canSyncCrm: eligible && probe.data === true,
    isSyncingCrm: mutation.isPending,
    handleSyncCrm: () => {
      if (quoteId && !mutation.isPending) mutation.mutate(quoteId);
    },
  };
}
