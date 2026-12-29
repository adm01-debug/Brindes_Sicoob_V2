import { supabase } from "@/integrations/supabase/client";
import type { Json, TablesInsert, TablesUpdate } from "@/integrations/supabase/types";
import type { OrderRow, OrderFilters, OrderItem, OrderStatus, OrderLogistics, OrderInvoice, OrderComment } from "@/types/orders";
import { ORDER_STATUS_LABELS } from "@/constants/orders";
import { logger } from "@/lib/logger";
import { invokeEdgeFunction } from "@/lib/edge-function-client";
import { createPrivateStorageReference, resolvePrivateStorageUrlSafe } from "@/lib/private-storage";

const PILOT_IMAGE_BUCKET = 'personalization-images';

export interface ConvertQuoteToOrderParams {
  quoteId: string;
  sellerId: string;
  organizationId?: string | null;
}

export interface ConvertedOrder {
  id: string;
  order_number: string;
  status: string;
  total: number;
}

function createOrderListQuery() {
  return supabase
    // rls-allow: scope self aplicado pelo chamador; demais papéis dependem de RLS
    .from("orders")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false });
}

type OrderListQuery = ReturnType<typeof createOrderListQuery>;

function applyOrderScope(query: OrderListQuery, sellerId: string, scope: string): OrderListQuery {
  return scope === "self" && sellerId ? query.eq("seller_id", sellerId) : query;
}

function applyOrderFieldFilters(query: OrderListQuery, filters?: OrderFilters): OrderListQuery {
  let filtered = query;
  if (filters?.status && filters.status !== "all") filtered = filtered.eq("status", filters.status);
  if (filters?.clientCompany) filtered = filtered.ilike("client_company", `%${filters.clientCompany}%`);
  if (filters?.startDate) filtered = filtered.gte("created_at", filters.startDate);
  if (filters?.endDate) filtered = filtered.lte("created_at", filters.endDate);
  return filtered;
}

function applyOrderSearch(query: OrderListQuery, searchValue?: string): OrderListQuery {
  let filtered = query;
  if (searchValue) {
    const search = searchValue.trim();
    filtered = filtered.or(`order_number.ilike.%${search}%,client_name.ilike.%${search}%,client_company.ilike.%${search}%`);
  }
  return filtered;
}

function applyOrderListFilters(
  query: OrderListQuery,
  sellerId: string,
  scope: string,
  filters?: OrderFilters,
): OrderListQuery {
  let filtered = applyOrderScope(query, sellerId, scope);
  filtered = applyOrderFieldFilters(filtered, filters);
  return applyOrderSearch(filtered, filters?.search);
}

export class OrderService {
  static async list(sellerId: string, scope: string, filters?: OrderFilters & { page?: number; pageSize?: number }): Promise<{ data: OrderRow[]; count: number | null }> {
    const page = filters?.page || 1;
    const pageSize = filters?.pageSize || 20;
    const q = applyOrderListFilters(createOrderListQuery(), sellerId, scope, filters);

    try {
      const { data, error, count } = await q.range((page - 1) * pageSize, page * pageSize - 1);
      if (error) {
        logger.error("Error listing orders:", error);
        throw error;
      }
      return { data: (data ?? []) as OrderRow[], count };
    } catch (err) {
      logger.error("Unexpected error in OrderService.list:", err);
      throw err;
    }
  }

  static async getById(orderId: string) {
    if (!orderId) return null;
    // rls-allow: lookup por id; RLS valida ownership e organização
    const { data: order, error: orderError } = await supabase.from("orders").select("*").eq("id", orderId).maybeSingle();
    if (orderError) throw orderError;
    if (!order) return null;

    const { data: items, error: itemsError } = await supabase.from("order_items").select("*").eq("order_id", orderId);
    if (itemsError) throw itemsError;
    
    return {
      order: order as OrderRow,
      items: items as OrderItem[],
    };
  }

  static async update(orderId: string, patch: Partial<OrderRow>) {
    const { error } = await supabase
      // rls-allow: atualização por id; RLS valida ownership e organização
      .from("orders")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", orderId);
      
    if (error) throw error;
  }

  // Logistics Methods
  static async getLogistics(orderId: string) {
    const { data, error } = await supabase
      .from("order_logistics")
      .select("*")
      .eq("order_id", orderId)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;

    const { data: order, error: orderError } = await supabase
      // rls-allow: lookup por UUID para compor logística; a RLS valida ownership/organização.
      .from("orders")
      .select("shipping_type")
      .eq("id", orderId)
      .maybeSingle();
    if (orderError) throw orderError;

    return {
      id: data.id,
      order_id: data.order_id,
      tracking_number: data.tracking_code,
      carrier: data.carrier_name,
      shipping_type: order?.shipping_type ?? null,
      estimated_delivery: data.estimated_delivery,
      actual_delivery: data.actual_delivery,
      status: data.delivery_status,
      created_at: data.created_at ?? new Date(0).toISOString(),
      updated_at: data.updated_at ?? new Date(0).toISOString(),
    } satisfies OrderLogistics;
  }

  static async upsertLogistics(orderId: string, values: Partial<OrderLogistics>) {
    const existing = await this.getLogistics(orderId);
    const logisticsValues = {
      ...(values.tracking_number !== undefined && { tracking_code: values.tracking_number }),
      ...(values.carrier !== undefined && { carrier_name: values.carrier }),
      ...(values.estimated_delivery !== undefined && { estimated_delivery: values.estimated_delivery }),
      ...(values.actual_delivery !== undefined && { actual_delivery: values.actual_delivery }),
      ...(values.status !== undefined && { delivery_status: values.status }),
    };
    let saved;
    if (existing) {
      const { data, error } = await supabase
        .from("order_logistics")
        .update(logisticsValues)
        .eq("id", existing.id)
        .select()
        .single();
      if (error) throw error;
      saved = data;
    } else {
      const { data, error } = await supabase
        .from("order_logistics")
        .insert({ order_id: orderId, ...logisticsValues })
        .select()
        .single();
      if (error) throw error;
      saved = data;
    }

    if (values.shipping_type !== undefined) {
      await this.update(orderId, { shipping_type: values.shipping_type });
    }
    return saved;
  }

  // Invoices Methods
  static async listInvoices(orderId: string) {
    const { data, error } = await supabase
      .from("order_invoices")
      .select("*")
      .eq("order_id", orderId);
    if (error) throw error;
    return data as OrderInvoice[];
  }

  static async addInvoice(orderId: string, values: Partial<OrderInvoice> & Pick<OrderInvoice, "invoice_number" | "amount">) {
    const { data, error } = await supabase
      .from("order_invoices")
      .insert({ order_id: orderId, ...values })
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  // Comments Methods
  static async listComments(orderId: string, filters?: { search?: string, page?: number, pageSize?: number }) {
    const page = filters?.page || 1;
    const pageSize = filters?.pageSize || 15;
    
    let query = supabase
      .from("order_comments")
      .select(`
        *,
        author:profiles!order_comments_author_id_fkey(full_name, avatar_url)
      `, { count: 'exact' })
      .eq("order_id", orderId)
      .order("created_at", { ascending: false });

    if (filters?.search) {
      query = query.ilike("content", `%${filters.search}%`);
    }

    const { data, error, count } = await query.range((page - 1) * pageSize, page * pageSize - 1);
    if (error) throw error;
    return { comments: data as unknown as OrderComment[], count };
  }

  static async addComment(
    orderId: string,
    authorId: string,
    content: string,
    ...options: [isInternal?: boolean, attachments?: Json | null]
  ) {
    const [isInternal = false, attachments = null] = options;
    if (!content?.trim()) throw new Error("Conteúdo do comentário é obrigatório");

    const { data, error } = await supabase
      .from("order_comments")
      .insert({
        order_id: orderId,
        author_id: authorId,
        content: content.trim(),
        is_internal: isInternal,
        attachments
      })
      .select()
      .single();
    if (error) {
      logger.error("Error adding order comment:", error);
      throw error;
    }
    // SIC-115: mencoes reais. Antes o sugestor inseria "@Admin Central" fixo e
    // nenhum aviso saia ? o usuario achava que tinha avisado alguem.
    await OrderService.notificarMencoes(orderId, authorId, content.trim(), isInternal);
    return data;
  }

  /** Gestores elegiveis a mencao (mesmos papeis que veem a aba de comentarios). */
  static async listMentionableManagers(): Promise<Array<{ user_id: string; full_name: string; role: string }>> {
    const { data: roles, error: rolesError } = await supabase
      .from("user_roles")
      .select("user_id, role")
      .in("role", ["admin", "dev", "supervisor", "manager", "gerente_pa"]);
    if (rolesError) throw rolesError;

    const ids = Array.from(new Set((roles ?? []).map((r) => r.user_id)));
    if (ids.length === 0) return [];

    const { data: perfis, error: perfisError } = await supabase
      .from("profiles")
      .select("user_id, full_name")
      .in("user_id", ids)
      .eq("is_active", true)
      .order("full_name");
    if (perfisError) throw perfisError;

    const papelPorUsuario = new Map((roles ?? []).map((r) => [r.user_id, r.role]));
    return (perfis ?? []).map((p) => ({
      user_id: p.user_id,
      full_name: p.full_name ?? "Sem nome",
      role: papelPorUsuario.get(p.user_id) ?? "manager",
    }));
  }

  /** Extrai as mencoes "@Nome" presentes no texto (SIC-115). */
  static extrairMencoes(content: string): string[] {
    return Array.from(content.matchAll(/@([^\s@,.;:!?]+)/gu))
      .map((m) => (m[1] ?? "").trim())
      .filter((nome) => nome.length > 0);
  }

  /** Notifica cada gestor mencionado no comentario. Retorna quantos foram avisados. */
  static async notificarMencoes(
    orderId: string,
    authorId: string,
    content: string,
    isInternal: boolean,
  ): Promise<number> {
    const nomes = OrderService.extrairMencoes(content);
    if (nomes.length === 0) return 0;

    const gestores = await OrderService.listMentionableManagers();
    const alvos = gestores.filter((g) =>
      nomes.some((nome) => {
        const procurado = nome.toLowerCase();
        const completo = g.full_name.toLowerCase();
        return completo === procurado || completo.startsWith(`${procurado} `);
      }));

    if (alvos.length === 0) return 0;

    const { data: autor } = await supabase.from("profiles").select("full_name").eq("user_id", authorId).maybeSingle();
    const autorNome = autor?.full_name ?? "Alguem";
    const resumo = content.length > 140 ? `${content.slice(0, 140)}...` : content;
    const destinatarios = alvos.filter((a) => a.user_id !== authorId);

    if (destinatarios.length === 0) return 0;

    const { error } = await supabase.from("workspace_notifications").insert(
      destinatarios.map((destino) => ({
        user_id: destino.user_id,
        title: `${autorNome} mencionou voce em um pedido`,
        message: resumo,
        type: "info",
        category: "order_mention",
        action_url: `/sicoob/pedidos/${orderId}`,
        is_read: false,
        metadata: {
          source: "order_comments",
          order_id: orderId,
          author_id: authorId,
          is_internal: isInternal,
          incident_key: `order_mention:${orderId}:${destino.user_id}:${Date.now()}`,
        },
      })),
    );
    if (error) {
      logger.error("Error notifying order mentions:", error);
      return 0;
    }
    return destinatarios.length;
  }

  static async logAudit(params: {
    orderId: string;
    eventType: string;
    description: string;
    metadata: Json;
    createdByName?: string;
  }) {
    const { error } = await supabase.rpc('log_order_audit_event', {
      p_order_id: params.orderId,
      p_event_type: params.eventType,
      p_description: params.description,
      p_metadata: params.metadata,
      p_created_by_name: params.createdByName
    });
    if (error) throw error;
  }

  static async listAuditEvents(orderId: string, filters?: { event_type?: string, search?: string }) {
    let query = supabase
      .from('order_audit_events')
      .select('*, created_at:occurred_at')
      .eq('order_id', orderId)
      .order('occurred_at', { ascending: false });

    if (filters?.event_type && filters.event_type !== 'all') {
      query = query.eq('event_type', filters.event_type);
    }

    if (filters?.search) {
      query = query.ilike('description', `%${filters.search}%`);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;
  }

  // Pilot Approvals Methods
  static async listPilotApprovals(orderId: string) {
    const { data, error } = await supabase
      .from("order_pilot_approvals")
      .select("*")
      .eq("order_id", orderId)
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    return Promise.all((data ?? []).map(async (approval) => ({
      ...approval,
      // Falha de midia isolada por campo: uma foto removida nao pode esconder
      // todas as aprovacoes do pedido.
      mockup_url: await resolvePrivateStorageUrlSafe(approval.mockup_url, PILOT_IMAGE_BUCKET) ?? approval.mockup_url,
      mockup_thumbnail_url: await resolvePrivateStorageUrlSafe(approval.mockup_thumbnail_url, PILOT_IMAGE_BUCKET),
    })));
  }

  static async createPilotApproval(payload: TablesInsert<"order_pilot_approvals">) {
    const { data, error } = await supabase
      .from("order_pilot_approvals")
      .insert(payload)
      .select()
      .single();
    
    if (error) throw error;
    return data;
  }

  static async updatePilotApprovalStatus(id: string, payload: TablesUpdate<"order_pilot_approvals">) {
    const { error } = await supabase
      .from("order_pilot_approvals")
      .update(payload)
      .eq("id", id);
    
    if (error) throw error;
  }

  static async uploadPilotPhoto(orderId: string, file: File) {
    const fileExt = file.name.split('.').pop();
    const fileName = `${orderId}/${Math.random()}.${fileExt}`;
    const filePath = `pilots/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from(PILOT_IMAGE_BUCKET)
      .upload(filePath, file);

    if (uploadError) throw uploadError;

    return createPrivateStorageReference(PILOT_IMAGE_BUCKET, filePath);
  }

  // Order Templates Methods
  static async listTemplates() {
    const { data, error } = await supabase
      .from("order_templates")
      .select("*, items:order_template_items(*)")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  }

  static async deleteTemplate(id: string) {
    const { error } = await supabase.from("order_templates").delete().eq("id", id);
    if (error) throw error;
  }

  /**
   * Salva um pedido existente como modelo reutilizável (DB-13).
   *
   * Só os campos que fazem sentido reaproveitar são copiados: preço e produto
   * sim, quantidade e observação do pedido original não — o modelo vira ponto
   * de partida, não cópia. O `user_id` é sempre o usuário da sessão, que é o
   * que a política `templates_insert_self` exige.
   */
  /**
   * Carrega o pedido e devolve so os itens de catalogo. Pedido sem item de
   * catalogo nao vira modelo: o botao salvaria um modelo vazio.
   */
  private static async carregarPedidoParaModelo(orderId: string) {
    const { data: order, error: orderError } = await supabase
      // rls-allow: lookup por id; RLS valida ownership e organizacao
      .from("orders")
      .select("id, client_id, order_items(product_id, product_sku, product_name, unit_price)")
      .eq("id", orderId)
      .maybeSingle();
    if (orderError) throw orderError;
    if (!order) throw new Error("Pedido nao encontrado.");

    const itens = ((order as unknown as { order_items?: Array<Record<string, unknown>> }).order_items ?? [])
      .filter((i) => i.product_id);
    if (itens.length === 0) throw new Error("Este pedido nao tem itens de catalogo para salvar como modelo.");
    return { order, itens };
  }

  /** Converte os itens do pedido nas linhas do modelo, uma por item vendavel. */
  private static montarItensDoModelo(itens: Array<Record<string, unknown>>, templateId: string) {
    return itens.map((item, position) => ({
      template_id: templateId,
      product_id: String(item.product_id),
      variant_sku: (item.product_sku as string | null) ?? null,
      product_name: (item.product_name as string | null) ?? null,
      quantity: 1,
      unit_price: (item.unit_price as number | null) ?? null,
      position,
    }));
  }

  static async createTemplateFromOrder(orderId: string, name: string, description?: string) {
    const nome = name.trim();
    if (!nome) throw new Error("Informe um nome para o modelo.");

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Sessão expirada: entre novamente para salvar o modelo.");

    const { order, itens } = await OrderService.carregarPedidoParaModelo(orderId);

    const { data: template, error: templateError } = await supabase
      .from("order_templates")
      .insert({
        user_id: user.id,
        name: nome,
        description: description?.trim() || null,
        source_order_id: orderId,
        client_id: (order as unknown as { client_id?: string | null }).client_id ?? null,
      })
      .select("id")
      .single();
    if (templateError) throw templateError;

    const linhas = OrderService.montarItensDoModelo(itens, template.id);

    const { error: itemsError } = await supabase.from("order_template_items").insert(linhas);
    if (itemsError) {
      // Modelo sem itens seria um botão que não faz nada: desfaz a criação.
      await supabase.from("order_templates").delete().eq("id", template.id);
      throw itemsError;
    }

    return template.id as string;
  }

  static async getApprovalHistory(orderId: string) {
    const { data, error } = await supabase
      .from("order_approval_history")
      .select("*")
      .eq("order_id", orderId)
      .order("created_at", { ascending: false });
    if (error) throw error;

    // approver_id referencia auth.users(id), sem FK para profiles — o PostgREST
    // não consegue embutir `approver:approver_id(...)`. Busca-se profiles à parte.
    const approverIds = Array.from(
      new Set((data ?? []).map((h) => h.approver_id).filter((id): id is string => !!id))
    );
    const approverMap = new Map<string, { full_name: string | null }>();
    if (approverIds.length > 0) {
      const { data: approvers } = await supabase
        .from("profiles")
        .select("user_id, full_name")
        .in("user_id", approverIds);
      for (const a of approvers ?? []) {
        approverMap.set(a.user_id, { full_name: a.full_name });
      }
    }

    return (data ?? []).map((h) => ({
      ...h,
      approver: h.approver_id ? approverMap.get(h.approver_id) ?? null : null,
    }));
  }

  static async getSmartAlerts() {
    const { data: pending } = await supabase
      // rls-allow: alerta administrativo; RLS aplica papel e organização
      .from("orders")
      .select("id, created_at")
      .eq("status", "enviado_gestor");
    
    return pending || [];
  }






  static async notifyStatusChange(params: {
    orderId: string;
    userId: string;
    userEmail: string;
    newStatus: OrderStatus;
    oldStatus: string;
    notes?: string;
  }) {
    const statusLabel = ORDER_STATUS_LABELS[params.newStatus];
    
    await supabase.from('notifications').insert({
      user_id: params.userId,
      title: "Status do Pedido Atualizado",
      message: `O pedido #${params.orderId.slice(0, 8)} mudou para ${statusLabel}`,
      type: 'info',
      category: 'status',
      source_system: 'compras',
      source_entity_type: 'order',
      source_entity_id: params.orderId,
      action_url: `/pedidos/${params.orderId}`
    });

    try {
      // O servidor resolve destinatário, número e status a partir do pedido.
      await invokeEdgeFunction('send-transactional-email', {
        body: {
          event_type: 'sicoob_order_status_change',
          order_id: params.orderId,
          notes: params.notes,
        }
      });
    } catch (e) {
      console.error('Email notification failed:', e);
    }
  }

  static async duplicate(
    orderId: string,
    idempotencyKey: string = crypto.randomUUID(),
  ): Promise<OrderRow> {
    const { data, error } = await supabase.rpc("duplicate_order_atomic", {
      p_order_id: orderId,
      p_idempotency_key: idempotencyKey,
    });
    if (error) throw error;

    const duplicated = Array.isArray(data) ? data[0] : data;
    if (!duplicated?.id || !duplicated?.order_number) {
      throw new Error("O banco não confirmou a duplicação integral do pedido");
    }
    return duplicated as OrderRow;
  }

  static async convertQuoteToOrder({ quoteId }: ConvertQuoteToOrderParams): Promise<ConvertedOrder> {
    try {
      const { data, error } = await supabase.rpc("convert_quote_to_sicoob_order", {
        p_quote_id: quoteId,
      });
      if (error) throw error;

      const order = Array.isArray(data) ? data[0] : data;
      if (!order?.id || !order?.order_number) {
        throw new Error("O banco não confirmou a criação do pedido Sicoob");
      }
      return {
        id: order.id,
        order_number: order.order_number,
        status: order.status,
        total: Number(order.total_amount ?? 0),
      };
    } catch (error: unknown) {
      logger.error("Error converting quote to order:", error);
      throw error;
    }
  }
}
