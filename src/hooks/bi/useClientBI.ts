/**
 * useClientBI — orquestra estatísticas 360° do cliente.
 * Usa exclusivamente pedidos persistidos. Ausência de histórico e falha de
 * consulta são estados explícitos; dados fictícios nunca entram nos KPIs.
 * Sprint 3: também calcula deltas vs período anterior (90d atual vs 90d anteriores).
 */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClientOrdersHistory } from "@/hooks/useClientOrdersHistory";
import { isDemoClient } from "@/lib/bi/demoClient";
import { resolveBICategory } from "@/lib/bi/categoryResolver";
import { MOCK_CLIENT_STATS } from "@/lib/bi/mockData";

export interface PeriodDelta {
  ltvDeltaPct: number;
  avgTicketDeltaPct: number;
  ordersCountDeltaPct: number;
  hasPreviousData: boolean;
}

export interface ClientBI {
  isMock: boolean;
  hasData: boolean;
  isUnavailable: boolean;
  ltv: number;
  avgTicket: number;
  ordersCount: number;
  lastOrderDate: string | null;
  daysSinceLastOrder: number | null;
  topCategories: Array<{ category: string; count: number; revenue: number }>;
  recentOrders: Array<{
    id: string;
    date: string;
    total: number;
    itemsCount: number;
    productPreview: string;
    isAnomaly: boolean;
    deviation: number; // z-score (σ)
  }>;
  /** Métricas restritas aos últimos 90 dias */
  current90d: { ltv: number; avgTicket: number; ordersCount: number };
  /** Métricas dos 90 dias anteriores (90-180d atrás) */
  previous90d: { ltv: number; avgTicket: number; ordersCount: number };
  /** Variação percentual current vs previous */
  delta: PeriodDelta;
  isLoading: boolean;
  error: unknown;
  refetch: () => Promise<unknown>;
}

export interface AvailableClientHistory {
  ltv: number;
  avgTicket: number;
  ordersCount: number;
  daysSinceLastOrder: number | null;
}

/** Falha de consulta nunca deve ser serializada como um cliente sem compras. */
export function getAvailableClientHistory(
  bi: Pick<ClientBI, "isUnavailable" | "ltv" | "avgTicket" | "ordersCount" | "daysSinceLastOrder">,
): AvailableClientHistory | null {
  if (bi.isUnavailable) return null;
  return {
    ltv: bi.ltv,
    avgTicket: bi.avgTicket,
    ordersCount: bi.ordersCount,
    daysSinceLastOrder: bi.daysSinceLastOrder,
  };
}

const DAY_MS = 86400000;

function pctDelta(current: number, previous: number): number {
  if (!previous || previous <= 0) return current > 0 ? 100 : 0;
  return ((current - previous) / previous) * 100;
}

export interface ClientOrderItemRow {
  order_id: string;
  product_name: string | null;
  quantity: number | null;
  unit_price: number | null;
}

const CLIENT_ORDER_ITEMS_LIMIT = 2000;

/**
 * Itens dos pedidos do cliente — fonte real da categoria principal.
 *
 * `topCategories` ficou vazio por muito tempo porque a categoria por PEDIDO
 * não estava sendo lida (só `orders`, sem os itens). Sai do mesmo par
 * `orders` → `order_items` que `useClientTopProducts` já usa, e a policy
 * `order_items_select_scope` cobre o mesmo escopo do pedido, então a RLS não
 * esconde item de pedido que o vendedor já enxerga.
 */
function useClientOrderItems(clientId?: string) {
  return useQuery<ClientOrderItemRow[]>({
    queryKey: ["client-order-items-for-category", clientId],
    enabled: !!clientId,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      if (!clientId) return [];
      const { data: orders, error: ordersError } = await supabase
        // rls-allow: filtrado por client_id; RLS aplica seller scope
        .from("orders")
        .select("id")
        .eq("client_id", clientId);
      if (ordersError) throw ordersError;
      if (!orders?.length) return [];

      const { data: items, error: itemsError } = await supabase
        .from("order_items")
        .select("order_id, product_name, quantity, unit_price")
        .in("order_id", orders.map((order) => order.id))
        .limit(CLIENT_ORDER_ITEMS_LIMIT);
      if (itemsError) throw itemsError;

      return (items ?? []) as ClientOrderItemRow[];
    },
  });
}

/**
 * Dobra os itens de pedido em categorias reais do cliente.
 *
 * A categoria sai de `resolveBICategory` (fonte única do BI), nunca de lista
 * fixa: assim o rótulo que aparece em `ClientCategoryRadar` é o mesmo usado no
 * resto do módulo. Pedido sem item não produz categoria — ausência de dado não
 * vira "Outros".
 */
export function calculateTopCategories(
  items: ClientOrderItemRow[],
): Array<{ category: string; count: number; revenue: number }> {
  const byCategory = new Map<string, { category: string; count: number; revenue: number }>();

  for (const item of items) {
    const name = item.product_name?.trim();
    if (!name) continue;
    const label = resolveBICategory(name).label;
    const quantity = Number(item.quantity) || 0;
    const revenue = quantity * (Number(item.unit_price) || 0);
    const current = byCategory.get(label) ?? { category: label, count: 0, revenue: 0 };
    current.count += quantity;
    current.revenue += revenue;
    byCategory.set(label, current);
  }

  return Array.from(byCategory.values())
    .sort((a, b) => b.revenue - a.revenue || b.count - a.count)
    .map((category) => ({ ...category, revenue: Math.round(category.revenue * 100) / 100 }));
}

export function useClientBI(clientId?: string): ClientBI {
  const demo = isDemoClient(clientId);
  const { data, isLoading, isError, error, refetch } = useClientOrdersHistory(demo ? undefined : clientId);
  const orderItems = useClientOrderItems(demo ? undefined : clientId);

  const topCategories = useMemo(
    () => calculateTopCategories(orderItems.data ?? []),
    [orderItems.data],
  );

  return useMemo(() => {
    if (demo) {
      return {
        isMock: true,
        hasData: true,
        isUnavailable: false,
        ...MOCK_CLIENT_STATS,
        recentOrders: MOCK_CLIENT_STATS.recentOrders.map((order) => ({
          ...order,
          isAnomaly: false,
          deviation: 0,
        })),
        current90d: {
          ltv: MOCK_CLIENT_STATS.ltv * 0.35,
          avgTicket: MOCK_CLIENT_STATS.avgTicket,
          ordersCount: Math.max(1, Math.floor(MOCK_CLIENT_STATS.ordersCount * 0.3)),
        },
        previous90d: {
          ltv: MOCK_CLIENT_STATS.ltv * 0.28,
          avgTicket: MOCK_CLIENT_STATS.avgTicket * 0.92,
          ordersCount: Math.max(1, Math.floor(MOCK_CLIENT_STATS.ordersCount * 0.25)),
        },
        delta: {
          ltvDeltaPct: 25,
          avgTicketDeltaPct: 8,
          ordersCountDeltaPct: 20,
          hasPreviousData: true,
        },
        isLoading: false,
        error: null,
        refetch: async () => undefined,
      };
    }

    if (!data || data.ordersCount === 0) {
      return {
        isMock: false,
        hasData: false,
        isUnavailable: isError,
        ltv: 0,
        avgTicket: 0,
        ordersCount: 0,
        lastOrderDate: null,
        daysSinceLastOrder: null,
        topCategories: [],
        recentOrders: [],
        current90d: { ltv: 0, avgTicket: 0, ordersCount: 0 },
        previous90d: { ltv: 0, avgTicket: 0, ordersCount: 0 },
        delta: {
          ltvDeltaPct: 0,
          avgTicketDeltaPct: 0,
          ordersCountDeltaPct: 0,
          hasPreviousData: false,
        },
        isLoading,
        error,
        refetch,
      };
    }

    const daysSince = data.lastOrderAt
      ? Math.floor((Date.now() - new Date(data.lastOrderAt).getTime()) / DAY_MS)
      : null;

    // Buckets temporais (90d / 90-180d)
    const now = Date.now();
    const cutCurrent = now - 90 * DAY_MS;
    const cutPrevious = now - 180 * DAY_MS;
    const valid = data.orders.filter((o) => o.status !== "cancelado");

    const inCurrent = valid.filter((o) => {
      const t = new Date(o.created_at).getTime();
      return t >= cutCurrent;
    });
    const inPrevious = valid.filter((o) => {
      const t = new Date(o.created_at).getTime();
      return t >= cutPrevious && t < cutCurrent;
    });

    const sumLtv = (arr: typeof valid) => arr.reduce((s, o) => s + (o.total ?? 0), 0);
    const cur = {
      ltv: sumLtv(inCurrent),
      ordersCount: inCurrent.length,
      avgTicket: inCurrent.length ? sumLtv(inCurrent) / inCurrent.length : 0,
    };
    const prev = {
      ltv: sumLtv(inPrevious),
      ordersCount: inPrevious.length,
      avgTicket: inPrevious.length ? sumLtv(inPrevious) / inPrevious.length : 0,
    };

    return {
      isMock: false,
      hasData: true,
      isUnavailable: isError,
      ltv: data.totalLtv,
      avgTicket: data.avgTicket,
      ordersCount: data.ordersCount,
      lastOrderDate: data.lastOrderAt,
      daysSinceLastOrder: daysSince,
      // Nunca o conjunto simulado aqui: este é o caminho de DADO REAL
      // (`isMock: false`), e a UI afirma "100% baseado em pedidos reais" quando
      // ele roda (ClientCategoryRadar). Devolver MOCK_CLIENT_STATS.topCategories
      // fazia `useClientsComparison.resolveTopCategory` eleger a MESMA categoria
      // fictícia como principal para todo cliente real. A categoria agora sai dos
      // itens dos pedidos do cliente e fica vazia quando ele ainda não tem item.
      topCategories,
      recentOrders: (() => {
        const totals = valid.map((o) => o.total ?? 0).filter((t) => t > 0);
        const mean = totals.length > 0 ? totals.reduce((s, v) => s + v, 0) / totals.length : 0;
        const variance =
          totals.length > 1
            ? totals.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / totals.length
            : 0;
        const sigma = Math.sqrt(variance);
        return data.orders.slice(0, 5).map((o) => {
          const total = o.total ?? 0;
          const dev = sigma > 0 ? (total - mean) / sigma : 0;
          return {
            id: o.order_number,
            date: o.created_at,
            total,
            itemsCount: 1,
            productPreview: o.notes?.slice(0, 60) ?? "Pedido",
            isAnomaly: Math.abs(dev) > 2 && totals.length >= 4,
            deviation: Math.round(dev * 10) / 10,
          };
        });
      })(),
      current90d: cur,
      previous90d: prev,
      delta: {
        ltvDeltaPct: pctDelta(cur.ltv, prev.ltv),
        avgTicketDeltaPct: pctDelta(cur.avgTicket, prev.avgTicket),
        ordersCountDeltaPct: pctDelta(cur.ordersCount, prev.ordersCount),
        hasPreviousData: inPrevious.length > 0,
      },
      isLoading,
      error,
      refetch,
    };
  }, [data, demo, error, isError, isLoading, refetch, topCategories]);
}
