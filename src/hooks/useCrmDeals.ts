import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  CRM_DEALS_QUERY_KEY,
  createCrmDeal,
  deleteCrmDeal,
  listCrmDeals,
  updateCrmDeal,
  type CrmDealUpsert,
} from '@/services/crmDealsService';

/** Negócios do CRM nativo; leitura/edição só para quem tem `can_manage_connections` (RLS). */
export function useCrmDeals() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: CRM_DEALS_QUERY_KEY });

  const list = useQuery({ queryKey: CRM_DEALS_QUERY_KEY, queryFn: () => listCrmDeals() });

  const create = useMutation({
    mutationFn: (payload: CrmDealUpsert) => createCrmDeal(payload),
    onSuccess: () => { toast.success('Negócio criado no CRM'); void invalidate(); },
    onError: (error: Error) => toast.error('Não foi possível criar o negócio', { description: error.message }),
  });

  const update = useMutation({
    mutationFn: (input: { id: string; payload: CrmDealUpsert }) => updateCrmDeal(input.id, input.payload),
    onSuccess: () => { toast.success('Negócio atualizado no CRM'); void invalidate(); },
    onError: (error: Error) => toast.error('Não foi possível atualizar o negócio', { description: error.message }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteCrmDeal(id),
    onSuccess: () => { toast.success('Negócio excluído do CRM'); void invalidate(); },
    onError: (error: Error) => toast.error('Não foi possível excluir o negócio', { description: error.message }),
  });

  return { list, create, update, remove };
}