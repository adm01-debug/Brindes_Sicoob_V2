import { supabase } from '@/integrations/supabase/client';

export const SUPPORT_TICKETS_QUERY_KEY = ['support-tickets'] as const;

export type SupportCategoria =
  | 'quantidade'
  | 'arte'
  | 'verba'
  | 'entrega'
  | 'acesso'
  | 'orcamento'
  | 'analise_tecnica'
  | 'outro';

export type SupportStatus =
  | 'aberto'
  | 'em_atendimento'
  | 'aguardando_cooperado'
  | 'resolvido'
  | 'cancelado';

export interface SupportTicket {
  id: string;
  protocol: string | null;
  assunto: string;
  categoria: SupportCategoria;
  prioridade: 'baixa' | 'normal' | 'alta';
  status: SupportStatus;
  descricao: string;
  pagina: string | null;
  referencia: string | null;
  aberto_por: string | null;
  atendente_id: string | null;
  resolvido_em: string | null;
  solucao: string | null;
  created_at: string;
  updated_at: string;
}

export interface SupportTicketEvent {
  id: string;
  ticket_id: string;
  from_status: string | null;
  to_status: string | null;
  note: string | null;
  actor_id: string | null;
  visivel_ao_cooperado: boolean;
  created_at: string;
}

export interface SupportTicketInput {
  assunto: string;
  categoria: SupportCategoria;
  descricao: string;
  pagina?: string | null;
  referencia?: string | null;
  prioridade?: 'baixa' | 'normal' | 'alta';
}

/** Chamados abertos pela Central de Ajuda (PLB-49). RLS mostra os próprios ou todos para supervisão. */
export async function listSupportTickets(): Promise<SupportTicket[]> {
  const { data, error } = await supabase
    .from('support_tickets' as never)
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return (data ?? []) as SupportTicket[];
}

export async function listSupportTicketEvents(ticketId: string): Promise<SupportTicketEvent[]> {
  const { data, error } = await supabase
    .from('support_ticket_events' as never)
    .select('*')
    .eq('ticket_id' as never, ticketId as never)
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as SupportTicketEvent[];
}

/** Abre o chamado pelo servidor: o autor é a sessão, nunca o corpo da chamada. */
export async function openSupportTicket(input: SupportTicketInput): Promise<SupportTicket> {
  const { data, error } = await supabase.rpc('support_open_ticket' as never, {
    p_assunto: input.assunto,
    p_categoria: input.categoria,
    p_descricao: input.descricao,
    p_pagina: input.pagina ?? null,
    p_referencia: input.referencia ?? null,
    p_prioridade: input.prioridade ?? 'normal',
  } as never);
  if (error) throw new Error(error.message);
  return data as unknown as SupportTicket;
}

export async function replySupportTicket(ticketId: string, note: string) {
  const { error } = await supabase.rpc('support_reply_ticket' as never, {
    p_ticket_id: ticketId,
    p_note: note,
  } as never);
  if (error) throw new Error(error.message);
}
/**
 * PLB-12: pedido de avaliação de produto com ficha incompleta. Vira chamado
 * `analise_tecnica` com protocolo, referenciando o produto, para que a
 * supervisão responda e a resposta fique ligada ao catálogo.
 */
export async function requestProductTechnicalAnalysis(input: {
  productId: string;
  productName: string;
  pecasFaltantes: string[];
  observacao?: string | null;
}): Promise<SupportTicket> {
  const { data, error } = await supabase.rpc('support_request_technical_analysis' as never, {
    p_product_id: input.productId,
    p_product_name: input.productName,
    p_pecas_faltantes: input.pecasFaltantes,
    p_observacao: input.observacao?.trim() || null,
  } as never);
  if (error) throw new Error(error.message);
  return data as unknown as SupportTicket;
}
