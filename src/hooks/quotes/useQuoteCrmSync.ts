import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { isQuoteEligibleForCrmSync, syncQuoteToCrm } from '@/services/quoteCrmSync';

interface UseQuoteCrmSyncParams {
  quoteId: string | undefined;
  status: string | null | undefined;
  /** Chamado após o CRM confirmar, para recarregar o orçamento (negócio, synced_at). */
  onSynced: () => void;
}

/**
 * Botão "Enviar ao CRM" do orçamento. Só aparece com orçamento enviado/aprovado — o CRM é
 * nativo, então não há integração externa a configurar.
 */
export function useQuoteCrmSync({ quoteId, status, onSynced }: UseQuoteCrmSyncParams) {
  const canSyncCrm = !!quoteId && isQuoteEligibleForCrmSync(status);
  const mutation = useMutation({
    mutationFn: (id: string) => syncQuoteToCrm(id),
    onSuccess: (result) => {
      toast.success(result.created ? 'Orçamento enviado ao CRM' : 'Negócio do CRM atualizado');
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