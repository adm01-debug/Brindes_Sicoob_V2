import { describe, expect, it } from "vitest";

import { buildSmartAlerts, type SmartAlertOrder } from "@/hooks/bi/useSmartAlerts";

/**
 * ADM-41 — os alertas eram literais ("3 pedidos em produção há mais de 5 dias").
 * Cada regra abaixo precisa provar que o alerta só aparece quando o dado
 * sustenta a afirmação, e some quando não sustenta.
 */
const NOW = new Date("2026-11-30T12:00:00Z");
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000).toISOString();

const pedido = (over: Partial<SmartAlertOrder> = {}): SmartAlertOrder => ({
  status: "completed",
  created_at: daysAgo(1),
  total_amount: 1000,
  ...over,
});

describe("buildSmartAlerts — regras reais", () => {
  it("não dispara nada com operação em dia", () => {
    expect(buildSmartAlerts({ orders: [pedido()], goalAmount: 100_000, now: NOW })).toEqual([]);
  });

  it("acusa pedido parado em produção além do prazo, contando quantos são", () => {
    const orders = [
      pedido({ status: "in_production", created_at: daysAgo(9) }),
      pedido({ status: "in_production", created_at: daysAgo(7) }),
      pedido({ status: "in_production", created_at: daysAgo(1) }),
    ];
    const alerta = buildSmartAlerts({ orders, goalAmount: 0, now: NOW }).find((a) => a.id === "producao-parada");
    expect(alerta?.message).toBe("2 pedidos em produção há mais de 5 dias");
    expect(alerta?.severity).toBe("high");
  });

  it("não acusa pedido em produção que ainda está dentro do prazo", () => {
    const orders = [pedido({ status: "in_production", created_at: daysAgo(3) })];
    expect(buildSmartAlerts({ orders, goalAmount: 0, now: NOW }).map((a) => a.id)).not.toContain("producao-parada");
  });

  it("avisa quando há pedido aguardando aprovação", () => {
    const orders = [pedido({ status: "waiting_approval" })];
    const alerta = buildSmartAlerts({ orders, goalAmount: 0, now: NOW }).find((a) => a.id === "aprovacao-pendente");
    expect(alerta?.message).toBe("1 pedido aguardando aprovação");
  });

  it("calcula o progresso da meta com o faturamento real do mês, ignorando cancelados", () => {
    const orders = [
      pedido({ total_amount: 50_000, created_at: daysAgo(2) }),
      pedido({ total_amount: 40_000, created_at: daysAgo(3) }),
      pedido({ total_amount: 90_000, status: "cancelled", created_at: daysAgo(4) }),
    ];
    const alerta = buildSmartAlerts({ orders, goalAmount: 100_000, now: NOW }).find((a) => a.id === "meta-proxima");
    expect(alerta?.message).toContain("90%");
  });

  it("comemora a meta batida em vez de avisar progresso", () => {
    const orders = [pedido({ total_amount: 120_000, created_at: daysAgo(2) })];
    const ids = buildSmartAlerts({ orders, goalAmount: 100_000, now: NOW }).map((a) => a.id);
    expect(ids).toContain("meta-atingida");
    expect(ids).not.toContain("meta-proxima");
  });

  it("não fala de meta quando ela não está configurada", () => {
    const orders = [pedido({ total_amount: 999_999, created_at: daysAgo(2) })];
    const ids = buildSmartAlerts({ orders, goalAmount: 0, now: NOW }).map((a) => a.id);
    expect(ids).not.toContain("meta-atingida");
    expect(ids).not.toContain("meta-proxima");
  });

  it("acusa queda de ritmo comparando com a semana anterior", () => {
    const orders = [
      pedido({ created_at: daysAgo(1) }),
      pedido({ created_at: daysAgo(9) }),
      pedido({ created_at: daysAgo(10) }),
      pedido({ created_at: daysAgo(11) }),
      pedido({ created_at: daysAgo(12) }),
    ];
    const alerta = buildSmartAlerts({ orders, goalAmount: 0, now: NOW }).find((a) => a.id === "ritmo-pedidos");
    expect(alerta?.message).toContain("75% menos pedidos");
  });

  it("não acusa queda sem semana anterior para comparar", () => {
    const orders = [pedido({ created_at: daysAgo(1) })];
    expect(buildSmartAlerts({ orders, goalAmount: 0, now: NOW }).map((a) => a.id)).not.toContain("ritmo-pedidos");
  });
});