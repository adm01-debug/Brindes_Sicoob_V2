import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { isQuoteEligibleForCrmSync, syncQuoteToCrm } from '@/services/quoteCrmSync';
import { CRM_DEALS_QUERY_KEY } from '@/services/crmDealsService';

import { MAX_CRM_SYNC_ATTEMPTS, crmSyncRetryDelay, dequeueCrmSync, enqueueCrmSyncFailure } from '@/lib/crmSyncQueue';
import { useCrmSyncRetryQueue } from './useCrmSyncRetryQueue';

export const QUOTE_CRM_DEAL_QUERY_KEY = 'quote-crm-deal' as const;

interface UseQuoteCrmSyncParams {
  quoteId: string | undefined;
  status: string | null | undefined;
  /** Chamado após o CRM confirmar, para recarregar o orçamento (negócio, status da sync). */
  onSynced: () => void;
}

interface QuoteCrmDealState {
  /** `true` quando a tabela `crm_deals` responde (migration do CRM nativo aplicada). */
  available: boolean;
  dealId: string | null;
}

const CRM_TABLE_MISSING_CODES = new Set(['42P01', 'PGRST205']);

function isMissingCrmRelation(error: { code?: string | null; message?: string | null }): boolean {
  if (error.code && CRM_TABLE_MISSING_CODES.has(error.code)) return true;
  return /relation .*crm_deals.* does not exist|could not find the table .*crm_deals/i.test(error.message ?? '');
}

/**
 * Lê pelo `quote_id` o negócio nativo vinculado ao orçamento. Antes de a migration do CRM
 * nativo (PLC-42) ser aplicada a tabela não existe: a leitura responde `available: false` e a
 * tela não oferece ações que chamariam uma RPC inexistente.
 */
async function loadQuoteCrmDeal(quoteId: string): Promise<QuoteCrmDealState> {
  const { data, error } = await supabase
    .from('crm_deals')
    .select('id')
    .eq('quote_id', quoteId)
    .maybeSingle();
  if (error) {
    if (isMissingCrmRelation(error)) return { available: false, dealId: null };
    return { available: true, dealId: null };
  }
  return { available: true, dealId: typeof data?.id === 'string' ? data.id : null };
}

/**
 * Botão "Sincronizar com CRM" do orçamento. Só aparece com orçamento enviado/aprovado e com o
 * CRM nativo disponível no banco — o CRM é nativo (`sync_quote_to_crm`), então não há integração
 * externa a configurar.
 */
export function useQuoteCrmSync({ quoteId, status, onSynced }: UseQuoteCrmSyncParams) {
  const queryClient = useQueryClient();
  const dealQuery = useQuery({
    queryKey: [QUOTE_CRM_DEAL_QUERY_KEY, quoteId],
    enabled: !!quoteId,
    retry: false,
    staleTime: 30_000,
    queryFn: () => loadQuoteCrmDeal(quoteId as string),
  });
  const eligible = !!quoteId && isQuoteEligibleForCrmSync(status);
  const crmAvailable = dealQuery.data?.available === true;
  const canSyncCrm = eligible && crmAvailable;
  const crmDealId = dealQuery.data?.dealId ?? null;
  const mutation = useMutation({
    mutationFn: (id: string) => syncQuoteToCrm(id),
    onSuccess: (result, id) => {
      dequeueCrmSync(id);
      toast.success(result.created ? 'Orçamento enviado ao CRM' : 'Negócio do CRM atualizado');
      if (quoteId) void queryClient.invalidateQueries({ queryKey: [QUOTE_CRM_DEAL_QUERY_KEY, quoteId] });
      void queryClient.invalidateQueries({ queryKey: CRM_DEALS_QUERY_KEY });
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

  useCrmSyncRetryQueue({ enabled: eligible && canSyncCrm, quoteId, onSynced });

  return {
    canSyncCrm,
    crmDealId,
    isSyncingCrm: mutation.isPending,
    handleSyncCrm: () => {
      if (quoteId && !mutation.isPending) mutation.mutate(quoteId);
    },
  };
}