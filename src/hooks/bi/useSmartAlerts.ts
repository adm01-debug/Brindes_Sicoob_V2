import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_MONTHLY_GOAL, parseGoalAmount } from "@/hooks/useMonthlySalesGoal";

/**
 * Alertas inteligentes do painel — ADM-41.
 *
 * Antes deste hook a lista era literal ("3 pedidos em produção há mais de 5
 * dias", "Meta… 85%"): números inventados que não mudavam com a operação, e
 * nenhum componente os exibia. Agora cada alerta sai de uma consulta real em
 * `sicoob_orders` / `admin_settings`, e o resultado vazio é resultado legítimo.
 */

export type SmartAlertSeverity = "high" | "medium" | "low";
export type SmartAlertType = "warning" | "info" | "success";

export interface SmartAlert {
  id: string;
  type: SmartAlertType;
  severity: SmartAlertSeverity;
  message: string;
  /** Rota opcional para o operador ir direto ao ponto que gerou o alerta. */
  href?: string;
}

/** Pedido parado em produção por mais dias que isto vira alerta. */
export const PRODUCTION_STALL_DAYS = 5;
/** Fração da meta mensal a partir da qual já compensa avisar o andamento. */
export const GOAL_PROGRESS_ALERT_PCT = 85;
/** Janela de comparação do ritmo de novos pedidos. */
export const VOLUME_WINDOW_DAYS = 7;

const STATUS_IN_PRODUCTION = ["in_production", "confirmed"];
const STATUS_FORA_DO_FATURAMENTO = ["cancelled", "rejected"];

export interface SmartAlertOrder {
  status: string | null;
  created_at: string;
  total_amount: number | null;
}

export interface SmartAlertsInput {
  orders: readonly SmartAlertOrder[];
  goalAmount: number;
  now?: Date;
}

const MS_PER_DAY = 86_400_000;

function daysBetween(from: string, to: Date): number {
  return (to.getTime() - new Date(from).getTime()) / MS_PER_DAY;
}

const fmtBRL = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

/**
 * Regras puras, separadas da consulta para poderem ser testadas sem banco.
 * Cada alerta só é emitido quando o dado sustenta a afirmação.
 */
function alertaProducaoParada(orders: readonly SmartAlertOrder[], now: Date): SmartAlert[] {
  const parados = orders.filter(
    (o) => o.status && STATUS_IN_PRODUCTION.includes(o.status) && daysBetween(o.created_at, now) > PRODUCTION_STALL_DAYS,
  );
  if (parados.length === 0) return [];
  const sujeito = parados.length === 1 ? "1 pedido" : `${parados.length} pedidos`;
  return [{
    id: "producao-parada",
    type: "warning",
    severity: "high",
    message: `${sujeito} em produção há mais de ${PRODUCTION_STALL_DAYS} dias`,
    href: "/pedidos",
  }];
}

function alertaAprovacaoPendente(orders: readonly SmartAlertOrder[]): SmartAlert[] {
  const pendentes = orders.filter((o) => o.status === "waiting_approval").length;
  if (pendentes === 0) return [];
  const sujeito = pendentes === 1 ? "1 pedido" : `${pendentes} pedidos`;
  return [{
    id: "aprovacao-pendente",
    type: "info",
    severity: "medium",
    message: `${sujeito} aguardando aprovação`,
    href: "/pedidos",
  }];
}

function alertaMeta(orders: readonly SmartAlertOrder[], goalAmount: number, now: Date): SmartAlert[] {
  if (goalAmount <= 0) return [];
  const mesAtual = `${now.getFullYear()}-${now.getMonth()}`;
  const faturamento = orders
    .filter((o) => !STATUS_FORA_DO_FATURAMENTO.includes(o.status ?? ""))
    .filter((o) => `${new Date(o.created_at).getFullYear()}-${new Date(o.created_at).getMonth()}` === mesAtual)
    .reduce((acc, o) => acc + (Number(o.total_amount) || 0), 0);
  const pct = (faturamento / goalAmount) * 100;

  if (pct >= 100) {
    return [{ id: "meta-atingida", type: "success", severity: "low", message: `Meta mensal atingida: ${fmtBRL(faturamento)} de ${fmtBRL(goalAmount)}` }];
  }
  if (pct >= GOAL_PROGRESS_ALERT_PCT) {
    return [{ id: "meta-proxima", type: "info", severity: "low", message: `Meta mensal em ${Math.round(pct)}%: ${fmtBRL(faturamento)} de ${fmtBRL(goalAmount)}` }];
  }
  return [];
}

function alertaRitmo(orders: readonly SmartAlertOrder[], now: Date): SmartAlert[] {
  const corteRecente = new Date(now.getTime() - VOLUME_WINDOW_DAYS * MS_PER_DAY);
  const corteAnterior = new Date(now.getTime() - 2 * VOLUME_WINDOW_DAYS * MS_PER_DAY);
  const recentes = orders.filter((o) => new Date(o.created_at) >= corteRecente).length;
  const anteriores = orders.filter((o) => {
    const d = new Date(o.created_at);
    return d >= corteAnterior && d < corteRecente;
  }).length;
  if (anteriores === 0 || recentes >= anteriores) return [];
  const quedaPct = Math.round(((anteriores - recentes) / anteriores) * 100);
  return [{
    id: "ritmo-pedidos",
    type: "warning",
    severity: "medium",
    message: `${quedaPct}% menos pedidos nos últimos ${VOLUME_WINDOW_DAYS} dias que na semana anterior`,
  }];
}

export function buildSmartAlerts({ orders, goalAmount, now = new Date() }: SmartAlertsInput): SmartAlert[] {
  return [
    ...alertaProducaoParada(orders, now),
    ...alertaAprovacaoPendente(orders),
    ...alertaMeta(orders, goalAmount, now),
    ...alertaRitmo(orders, now),
  ];
}

export function useSmartAlerts() {
  return useQuery<SmartAlert[]>({
    queryKey: ["smart-alerts"],
    queryFn: async () => {
      const [ordersRes, goalRes] = await Promise.all([
        supabase
          .from("sicoob_orders")
          .select("status, created_at, total_amount")
          .order("created_at", { ascending: false })
          .limit(1000),
        supabase.from("admin_settings").select("value").eq("key", "monthly_sales_goal").maybeSingle(),
      ]);

      if (ordersRes.error) throw ordersRes.error;

      return buildSmartAlerts({
        orders: (ordersRes.data ?? []) as SmartAlertOrder[],
        goalAmount: parseGoalAmount(goalRes.data?.value) ?? DEFAULT_MONTHLY_GOAL,
      });
    },
    staleTime: 5 * 60_000,
  });
}
