import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  fetchQuoteCrmSyncEnabled,
  isQuoteEligibleForCrmSync,
  syncQuoteToCrm,
} from '@/services/quoteCrmSync';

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
    onSuccess: () => {
      toast.success('Orçamento sincronizado com o CRM');
      onSynced();
    },
    onError: (error: Error) => {
      toast.error('Não foi possível sincronizar com o CRM', { description: error.message });
    },
  });

  return {
    canSyncCrm: eligible && probe.data === true,
    isSyncingCrm: mutation.isPending,
    handleSyncCrm: () => {
      if (quoteId && !mutation.isPending) mutation.mutate(quoteId);
    },
  };
}
