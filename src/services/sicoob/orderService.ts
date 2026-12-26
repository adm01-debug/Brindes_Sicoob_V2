import { SLA_APPROVAL_STAGES } from "@/lib/sicoob/sla-cycle";
import { supabase } from "@/integrations/supabase/client";
import { interpretarErroDeFuncao } from "@/lib/edge-function-error";
import { beginReorderIntent, completeReorderIntent } from "./reorderIdempotency";
import {
  canSicoobTransitionTo,
  type OrderStatus,
  type SicoobOrder,
  type SicoobOrderComment,
  type SicoobOrderItem,
  type SicoobOrderItemLog,
} from "@/types/sicoob/orders";
import type { Json } from "@/integrations/supabase/types";

const UNAUTHENTICATED_USER_ERROR = "Usuário não autenticado";

interface ApprovalTransitionInput {
  orderId: string;
  currentStatus: string;
  observations?: string;
}

interface OrderListFilters {
  search?: string;
  status?: string;
  sla_status?: string;
  statuses?: string[];
  pa_id?: string;
  cooperative_id?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

function createSicoobOrderQuery() {
  return supabase
    .from("sicoob_orders")
    .select("*, pa:postos_atendimento(nome), cooperativa:cooperativas(nome)", { count: "exact" });
}

type SicoobOrderQuery = ReturnType<typeof createSicoobOrderQuery>;

function applyStatusFilter(query: SicoobOrderQuery, filters?: OrderListFilters): SicoobOrderQuery {
  if (filters?.statuses?.length) return query.in("status", filters.statuses);
  if (filters?.status && filters.status !== "all") return query.eq("status", filters.status);
  return query;
}

function applySlaFilter(query: SicoobOrderQuery, filters?: OrderListFilters): SicoobOrderQuery {
  if (!filters?.sla_status || filters.sla_status === "all") return query;
  const filtered = query.eq("sla_status", filters.sla_status);
  // "Urgências" é o drill-down do cartão de SLA crítico, e o cartão só conta
  // pedidos em etapa de aprovação. Filtrar apenas por `sla_status` listava aqui
  // o pedido que já foi aprovado e cujo valor gravado ainda não foi recalculado
  // — o cartão mostrava zero e a lista mostrava o pedido.
  if (filters.sla_status === "critical") return filtered.in("status", [...SLA_APPROVAL_STAGES]);
  return filtered;
}

function applyOrganizationFilters(query: SicoobOrderQuery, filters?: OrderListFilters): SicoobOrderQuery {
  let filtered = query;
  if (filters?.pa_id && filters.pa_id !== "all") filtered = filtered.eq("pa_id", filters.pa_id);
  if (filters?.cooperative_id && filters.cooperative_id !== "all") {
    filtered = filtered.eq("cooperative_id", filters.cooperative_id);
  }
  return filtered;
}

function applyPeriodAndSearch(query: SicoobOrderQuery, filters?: OrderListFilters): SicoobOrderQuery {
  let filtered = query;
  if (filters?.from) filtered = filtered.gte("created_at", filters.from);
  if (filters?.to) filtered = filtered.lte("created_at", filters.to);
  if (filters?.search) {
    // Remove caracteres sintáticos do PostgREST (, ( )) que poderiam injetar condições extras
    const term = filters.search.toLowerCase().trim().replace(/[,()]/g, '');
    if (term) {
      filtered = filtered.or(`order_number.ilike.%${term}%,notes.ilike.%${term}%,tracking_code.ilike.%${term}%`);
    } else {
      // Busca original continha apenas pontuação removida — retornar zero resultados
      filtered = filtered.eq('order_number', '__no_match__');
    }
  }
  return filtered;
}

function applyPagination(query: SicoobOrderQuery, filters?: OrderListFilters): SicoobOrderQuery {
  if (!filters?.page || !filters.pageSize) return query;
  const from = (filters.page - 1) * filters.pageSize;
  return query.range(from, from + filters.pageSize - 1);
}

async function prepareOrderConfirmation({ orderId, currentStatus, observations }: ApprovalTransitionInput): Promise<void> {
  const { error } = await supabase.rpc('prepare_sicoob_order_confirmation', {
    p_order_id: orderId,
    p_expected_status: currentStatus,
    p_comment: observations || undefined,
  });
  if (error) throw error;
}

async function escalateOrderApproval({ orderId, currentStatus, observations }: ApprovalTransitionInput): Promise<void> {
  const reason = observations?.trim() || '';
  if (reason.length < 10) {
    throw new Error('Informe uma justificativa de escalação com ao menos 10 caracteres.');
  }

  const { error } = await supabase.rpc('request_sicoob_order_approval', {
    p_order_id: orderId,
    p_expected_status: currentStatus,
    p_reason: reason,
    p_threshold: 0,
    p_is_escalated: true,
  });
  if (error) throw error;
}

async function confirmOrderWithinApproval({ orderId, currentStatus }: ApprovalTransitionInput): Promise<void> {
  const { error } = await supabase.rpc('confirm_sicoob_order', {
    p_order_id: orderId,
    p_expected_status: currentStatus,
  });
  if (error) throw error;
}

const approvalTransitionHandlers: Record<string, (input: ApprovalTransitionInput) => Promise<void>> = {
  waiting_approval: prepareOrderConfirmation,
  escalated_to_board: escalateOrderApproval,
  confirmed: confirmOrderWithinApproval,
};

async function executeApprovalStatusTransition(
  orderId: string,
  status: string,
  currentStatus: string,
  observations?: string,
): Promise<boolean> {
  if (status === 'rejected') {
    throw new Error('Use a decisão de rejeição para registrar o motivo e preservar a auditoria.');
  }

  const handler = approvalTransitionHandlers[status];
  if (!handler) return false;

  await handler({ orderId, currentStatus, observations });
  return true;
}

/**
 * Serviço de pedidos Sicoob com verificações de autorização.
 * Nota: RLS no banco é a camada principal de segurança;
 * verificações no cliente melhoram a experiência do usuário.
 */
export const sicoobOrderService = {
  async listOrders(filters?: OrderListFilters): Promise<{ orders: SicoobOrder[], total: number }> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error(UNAUTHENTICATED_USER_ERROR);

    let query = applyStatusFilter(createSicoobOrderQuery(), filters);
    query = applySlaFilter(query, filters);
    query = applyOrganizationFilters(query, filters);
    query = applyPeriodAndSearch(query, filters);
    query = applyPagination(query, filters);

    const { data, error, count } = await query
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });
    if (error) throw error;
    
    return {
      orders: data as SicoobOrder[],
      total: count || 0
    };
  },

  async getOrderById(id: string): Promise<SicoobOrder> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error(UNAUTHENTICATED_USER_ERROR);

    const { data, error } = await supabase
      .from("sicoob_orders")
      .select("*")
      .eq("id", id)
      .single();
    if (error) throw error;
    return data as SicoobOrder;
  },


  async getOrderItems(orderId: string): Promise<SicoobOrderItem[]> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error(UNAUTHENTICATED_USER_ERROR);

    const { data, error } = await supabase
      .from("sicoob_order_items")
      .select("*")
      .eq("order_id", orderId);
    if (error) throw error;
    return data as SicoobOrderItem[];
  },

  async getItemLogs(orderId: string): Promise<SicoobOrderItemLog[]> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error(UNAUTHENTICATED_USER_ERROR);

    // `sicoob_order_item_logs.user_id` referencia `auth.users`, nao `public.profiles`:
    // o PostgREST nao resolve esse embed e devolve 400. O autor e resolvido em
    // uma segunda consulta por `profiles.user_id`.
    const { data, error } = await supabase
      .from("sicoob_order_item_logs")
      .select("id, action, old_data, new_data, created_at, user_id")
      .eq("order_id", orderId)
      .order("created_at", { ascending: false });
    if (error) throw error;

    const rows = data ?? [];
    const authorIds = [...new Set(rows.map((row) => row.user_id).filter((id): id is string => !!id))];
    const names = new Map<string, string>();
    if (authorIds.length > 0) {
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("user_id, full_name")
        .in("user_id", authorIds);
      if (profilesError) throw profilesError;
      for (const profile of profiles ?? []) {
        if (profile.full_name) names.set(profile.user_id, profile.full_name);
      }
    }

    return rows.map(({ user_id: authorId, ...log }) => {
      const displayName = authorId ? names.get(authorId) : undefined;
      return displayName ? { ...log, user: { display_name: displayName } } : log;
    }) as unknown as SicoobOrderItemLog[];
  },

  async updateOrderStatus(orderId: string, status: string, currentStatus?: string, observations?: string): Promise<void> {
    if (!currentStatus) {
      throw new Error("O status atual é obrigatório para evitar uma atualização concorrente.");
    }
    if (!canSicoobTransitionTo(currentStatus as OrderStatus, status as OrderStatus)) {
      throw new Error(`Transição de status inválida: de ${currentStatus} para ${status}`);
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error(UNAUTHENTICATED_USER_ERROR);

    const approvalTransitionExecuted = await executeApprovalStatusTransition(
      orderId,
      status,
      currentStatus,
      observations,
    );
    if (!approvalTransitionExecuted) {
      const { error } = await supabase.rpc('transition_sicoob_order_status', {
        p_order_id: orderId,
        p_expected_status: currentStatus,
        p_new_status: status,
        p_comment: observations || undefined,
      });
      if (error) throw error;
    }
  },

  /**
   * FE-092: envia o pedido acima do teto da cooperativa para a Diretoria.
   * A decisão final é do banco (`escalate_sicoob_order_above_board_ceiling`),
   * que também valida escopo, status e o teto configurado.
   */
  async escalateAboveBoardCeiling(orderId: string, currentStatus: string, reason?: string): Promise<void> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error(UNAUTHENTICATED_USER_ERROR);

    const { error } = await supabase.rpc('escalate_sicoob_order_above_board_ceiling', {
      p_order_id: orderId,
      p_expected_status: currentStatus,
      p_reason: reason?.trim() || undefined,
    });
    if (error) throw error;
  },

  async approveOrdersBulk(orderIds: string[]): Promise<{ successes: string[], failures: { id: string, reason: string }[] }> {
    const results = await Promise.allSettled(
      orderIds.map(async (id) => {
        const { data: order, error } = await supabase
          .from('sicoob_orders')
          .select('status')
          .eq('id', id)
          .maybeSingle();
        if (error) throw error;
        if (!order) throw new Error('Pedido não encontrado ou fora do seu escopo.');
        await this.updateOrderStatus(id, 'confirmed', order.status);
        return id;
      })
    );

    const successes: string[] = [];
    const failures: { id: string, reason: string }[] = [];

    results.forEach((res, index) => {
      if (res.status === 'fulfilled') {
        successes.push(res.value);
      } else {
        const orderId = orderIds[index];
        if (orderId) failures.push({ id: orderId, reason: res.reason?.message || "Erro desconhecido" });
      }
    });

    return { successes, failures };
  },

  async reorderOrder(orderId: string, suppliedKey?: string): Promise<string> {
    const intent = `order:${orderId}`;
    const { idempotencyKey, managed } = beginReorderIntent(intent, suppliedKey);
    const { data, error } = await supabase.functions.invoke('sicoob-reorder', {
      body: { orderId, idempotencyKey },
    });
    if (error) throw error;
    const newQuoteId = typeof data?.quoteId === 'string' ? data.quoteId : null;
    if (!newQuoteId) throw new Error('A recompra não retornou o orçamento criado.');
    completeReorderIntent(intent, idempotencyKey, managed);
    return newQuoteId;
  },

  async revalidateReorderQuote(quoteId: string): Promise<{
    catalogValidUntil: string | null;
    priceChangedItems: number;
    stockIsReserved: false;
  }> {
    const { data, error } = await supabase.functions.invoke('sicoob-reorder', {
      body: { revalidateQuoteId: quoteId },
    });
    if (error) {
      // Em resposta não-2xx o `data` vem nulo: a mensagem está no corpo, em `error.context`.
      const padrao = 'Tente novamente em alguns instantes.';
      const { mensagem, status = 0 } = await interpretarErroDeFuncao(error, padrao);
      throw new Error(status >= 500 ? padrao : mensagem);
    }
    if (data?.quoteId !== quoteId || data?.stockIsReserved !== false) {
      throw new Error('O servidor não confirmou a revalidação segura da recompra.');
    }
    return {
      catalogValidUntil: typeof data.catalogValidUntil === 'string' ? data.catalogValidUntil : null,
      priceChangedItems: Number(data.priceChangedItems ?? 0),
      stockIsReserved: false,
    };
  },

  async duplicateSicoobOrder(orderId: string): Promise<string> {
    return this.reorderOrder(orderId);
  },

  // Comentários do pedido Sicoob (PLB-40): tabela própria `sicoob_order_comments`,
  // nunca `order_comments` — essa última referencia `orders(id)` e nunca
  // `sicoob_orders(id)`, então o INSERT falharia por violação de FK.
  async listOrderComments(
    orderId: string,
    filters?: { search?: string; page?: number; pageSize?: number }
  ): Promise<{ comments: SicoobOrderComment[]; count: number | null }> {
    const page = filters?.page || 1;
    const pageSize = filters?.pageSize || 15;

    let query = supabase
      .from("sicoob_order_comments")
      .select(
        `*, author:profiles!sicoob_order_comments_author_id_fkey(full_name, avatar_url)`,
        { count: "exact" }
      )
      .eq("order_id", orderId)
      .order("created_at", { ascending: false });

    if (filters?.search) {
      query = query.ilike("content", `%${filters.search}%`);
    }

    const { data, error, count } = await query.range((page - 1) * pageSize, page * pageSize - 1);
    if (error) throw error;
    return { comments: (data ?? []) as unknown as SicoobOrderComment[], count };
  },

  async addOrderComment(
    orderId: string,
    authorId: string,
    content: string,
    options: { isInternal?: boolean; attachments?: Json | null } = {}
  ): Promise<SicoobOrderComment> {
    if (!content?.trim()) throw new Error("Conteúdo do comentário é obrigatório");
    const { isInternal = false, attachments = null } = options;

    const { data, error } = await supabase
      .from("sicoob_order_comments")
      .insert({
        order_id: orderId,
        author_id: authorId,
        content: content.trim(),
        is_internal: isInternal,
        attachments,
      })
      .select()
      .single();
    if (error) throw error;
    return data as unknown as SicoobOrderComment;
  },
};
