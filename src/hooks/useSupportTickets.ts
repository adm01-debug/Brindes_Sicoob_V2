import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  SUPPORT_TICKETS_QUERY_KEY,
  listSupportTicketEvents,
  listSupportTickets,
  openSupportTicket,
  replySupportTicket,
  type SupportTicketInput,
} from '@/services/supportTicketsService';

/** Chamados da Central de Ajuda; abertura e resposta passam pela RPC (PLB-49). */
export function useSupportTickets() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: SUPPORT_TICKETS_QUERY_KEY });

  const list = useQuery({ queryKey: SUPPORT_TICKETS_QUERY_KEY, queryFn: listSupportTickets });

  const open = useMutation({
    mutationFn: (input: SupportTicketInput) => openSupportTicket(input),
    onSuccess: (ticket) => {
      toast.success(`Chamado ${ticket.protocol ?? 'aberto'} registrado`, {
        description: 'Acompanhe a resposta aqui na Central de Ajuda.',
      });
      void invalidate();
    },
    onError: (error: Error) =>
      toast.error('Não foi possível abrir o chamado', { description: error.message }),
  });

  const reply = useMutation({
    mutationFn: (input: { ticketId: string; note: string }) =>
      replySupportTicket(input.ticketId, input.note),
    onSuccess: () => {
      toast.success('Resposta enviada');
      void invalidate();
    },
    onError: (error: Error) =>
      toast.error('Não foi possível responder', { description: error.message }),
  });

  return { list, open, reply };
}

export function useSupportTicketEvents(ticketId: string | null) {
  return useQuery({
    queryKey: [...SUPPORT_TICKETS_QUERY_KEY, ticketId, 'events'],
    queryFn: () => listSupportTicketEvents(ticketId as string),
    enabled: Boolean(ticketId),
  });
}