import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { isQuoteEligibleForCrmSync, syncQuoteToCrm } from '@/services/quoteCrmSync';
import { CRM_DEALS_QUERY_KEY } from '@/services/crmDealsService';

interface UseQuoteCrmSyncParams {
  quoteId: string | undefined;
  status: string | null | undefined;
  /** Chamado após o CRM confirmar, para recarregar o orçamento (negócio, status da sync). */
  onSynced: () => void;
}

/**
 * Botão "Sincronizar com CRM" do orçamento. Só aparece com orçamento enviado/aprovado — o CRM é
 * nativo (`sync_quote_to_crm`), então não há integração externa a configurar.
 */
export function useQuoteCrmSync({ quoteId, status, onSynced }: UseQuoteCrmSyncParams) {
  const queryClient = useQueryClient();
  const canSyncCrm = !!quoteId && isQuoteEligibleForCrmSync(status);
  const mutation = useMutation({
    mutationFn: (id: string) => syncQuoteToCrm(id),
    onSuccess: (result) => {
      toast.success(result.created ? 'Orçamento enviado ao CRM' : 'Negócio do CRM atualizado');
      void queryClient.invalidateQueries({ queryKey: CRM_DEALS_QUERY_KEY });
      onSynced();
    },
    onError: (error: Error) => {
      toast.error('Não foi possível sincronizar com o CRM', { description: error.message });
    },
  });

  return {
    canSyncCrm,
    isSyncingCrm: mutation.isPending,
    handleSyncCrm: () => {
      if (quoteId && !mutation.isPending) mutation.mutate(quoteId);
    },
  };
}