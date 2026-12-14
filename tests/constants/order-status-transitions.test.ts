import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { canTransitionTo, ORDER_STATUS_FLOW, VALID_TRANSITIONS } from "@/constants/orders";
import type { OrderStatus as MainOrderStatus } from "@/types/orders";
import {
  canSicoobTransitionTo,
  SICOOB_VALID_TRANSITIONS,
  ORDER_STATUS_CONFIG,
  type OrderStatus as SicoobOrderStatus,
} from "@/types/sicoob/orders";

/**
 * Lê o mapa `v_transitions jsonb := '{ ... }'::jsonb` da migration que define o
 * trigger de status e devolve no mesmo formato do TS.
 *
 * Existe para que a regra do front e a regra do banco não possam divergir: o
 * incidente de DOC-54 foi exatamente isso — `orders.status` em português com o
 * mapa do banco em inglês, e nenhum teste cruzava as duas pontas.
 */
function readSqlTransitionMap(migrationFile: string): Record<string, string[]> {
  const sql = readFileSync(join(process.cwd(), "supabase", "migrations", migrationFile), "utf8");
  const block = /v_transitions\s+jsonb\s*:=\s*'\{([\s\S]*?)\}'::jsonb/.exec(sql);
  const body = block?.[1];
  if (!body) {
    throw new Error(`Mapa v_transitions não encontrado em ${migrationFile}`);
  }

  const map: Record<string, string[]> = {};
  const entry = /"([a-z_]+)"\s*:\s*\[([^\]]*)\]/g;
  for (const match of body.matchAll(entry)) {
    const [key, list] = [match[1] ?? "", match[2] ?? ""];
    map[key] = list.split(",").map((value) => value.trim().replace(/^"|"$/g, "")).filter(Boolean);
  }
  return map;
}

const MAIN_STATUSES: MainOrderStatus[] = ORDER_STATUS_FLOW;
const SICOOB_STATUSES = Object.keys(SICOOB_VALID_TRANSITIONS) as SicoobOrderStatus[];

describe("workflow principal (orders) — src/constants/orders.ts", () => {
  it("percorre a cadeia completa até concluido", () => {
    const chain: MainOrderStatus[] = [
      "rascunho",
      "enviado_gestor",
      "aprovado_gestor",
      "enviado_vendedor",
      "em_producao",
      "em_separacao",
      "em_transporte",
      "entregue",
      "concluido",
    ];
    for (let i = 0; i < chain.length - 1; i += 1) {
      const from = chain[i] as MainOrderStatus;
      const to = chain[i + 1] as MainOrderStatus;
      expect(canTransitionTo(from, to), `${from} -> ${to}`).toBe(true);
    }
  });

  it("recusa pular etapa", () => {
    expect(canTransitionTo("rascunho", "aprovado_gestor")).toBe(false);
    expect(canTransitionTo("enviado_gestor", "enviado_vendedor")).toBe(false);
    expect(canTransitionTo("enviado_vendedor", "entregue")).toBe(false);
    expect(canTransitionTo("em_producao", "em_transporte")).toBe(false);
  });

  it("permite a devolução para correção e o cancelamento em qualquer etapa ativa", () => {
    expect(canTransitionTo("enviado_gestor", "rascunho")).toBe(true);
    for (const status of MAIN_STATUSES.filter((s) => s !== "concluido" && s !== "cancelado")) {
      expect(canTransitionTo(status, "cancelado"), `${status} -> cancelado`).toBe(true);
    }
  });

  it("trata estados terminais, status repetido e status desconhecido", () => {
    expect(VALID_TRANSITIONS.concluido).toEqual([]);
    expect(VALID_TRANSITIONS.cancelado).toEqual([]);
    for (const status of MAIN_STATUSES) {
      expect(canTransitionTo(status, status), `${status} -> ${status}`).toBe(true);
    }
    expect(canTransitionTo("rascunho", "in_production" as MainOrderStatus)).toBe(false);
    expect(canTransitionTo("status_que_nao_existe", "rascunho")).toBe(false);
    expect(VALID_TRANSITIONS["status_que_nao_existe" as MainOrderStatus]).toBeUndefined();
  });

  it("bate com o mapa gravado no banco", () => {
    const sqlMap = readSqlTransitionMap("20260927200207_duplicate_order_atomic.sql");
    expect(Object.keys(sqlMap).sort()).toEqual([...MAIN_STATUSES].sort());
    for (const status of MAIN_STATUSES) {
      expect([...(sqlMap[status] ?? [])].sort(), `transições de ${status}`).toEqual(
        [...VALID_TRANSITIONS[status]].sort(),
      );
    }
  });
});

describe("workflow Sicoob (sicoob_orders) — src/types/sicoob/orders.ts", () => {
  it("percorre a cadeia completa até completed", () => {
    const chain: SicoobOrderStatus[] = [
      "draft",
      "pending",
      "waiting_approval",
      "confirmed",
      "in_production",
      "in_separation",
      "in_transit",
      "delivered",
      "completed",
    ];
    for (let i = 0; i < chain.length - 1; i += 1) {
      const from = chain[i] as SicoobOrderStatus;
      const to = chain[i + 1] as SicoobOrderStatus;
      expect(canSicoobTransitionTo(from, to), `${from} -> ${to}`).toBe(true);
    }
  });

  it("recusa pular etapa", () => {
    expect(canSicoobTransitionTo("draft", "confirmed")).toBe(false);
    expect(canSicoobTransitionTo("draft", "delivered")).toBe(false);
    expect(canSicoobTransitionTo("confirmed", "delivered")).toBe(false);
  });

  it("mantém as rotas de exceção (alçada superior, legado logístico e reenvio)", () => {
    expect(canSicoobTransitionTo("waiting_approval", "escalated_to_board")).toBe(true);
    expect(canSicoobTransitionTo("escalated_to_board", "confirmed")).toBe(true);
    expect(canSicoobTransitionTo("confirmed", "logistic")).toBe(true);
    expect(canSicoobTransitionTo("logistic", "completed")).toBe(true);
    expect(canSicoobTransitionTo("rejected", "draft")).toBe(true);
    expect(canSicoobTransitionTo("rejected", "pending")).toBe(true);
  });

  it("trata estados terminais, status repetido e status desconhecido", () => {
    expect(SICOOB_VALID_TRANSITIONS.completed).toEqual([]);
    expect(SICOOB_VALID_TRANSITIONS.cancelled).toEqual([]);
    for (const status of SICOOB_STATUSES) {
      expect(canSicoobTransitionTo(status, status), `${status} -> ${status}`).toBe(true);
    }
    expect(canSicoobTransitionTo("draft", "rascunho" as SicoobOrderStatus)).toBe(false);
    expect(canSicoobTransitionTo("status_que_nao_existe" as SicoobOrderStatus, "draft")).toBe(false);
  });

  it("tem rótulo de UI para todo status do mapa", () => {
    expect(Object.keys(ORDER_STATUS_CONFIG).sort()).toEqual([...SICOOB_STATUSES].sort());
  });

  it("bate com o mapa gravado no banco", () => {
    const sqlMap = readSqlTransitionMap("20260911143000_sicoob_order_budget_atomicity.sql");
    expect(Object.keys(sqlMap).sort()).toEqual([...SICOOB_STATUSES].sort());
    for (const status of SICOOB_STATUSES) {
      // C-01: o banco expõe `waiting_approval` e `confirmed` como etapas
      // separadas da mesma operação; o front aceita o atalho `pending -> confirmed`
      // consumido por `confirm_sicoob_order`. Toda transição do banco continua
      // exigida no front.
      const allowedHere = ["pending"].includes(status) ? ["confirmed"] : [];
      expect([...(sqlMap[status] ?? [])].sort(), `transições de ${status}`).toEqual(
        [...SICOOB_VALID_TRANSITIONS[status].filter((next) => !allowedHere.includes(next))].sort(),
      );
    }
  });

  it("aceita pending -> confirmed porque é o desfecho do botão Aprovar dentro da alçada (C-01)", () => {
    expect(canSicoobTransitionTo("pending", "confirmed")).toBe(true);
    expect(canSicoobTransitionTo("pending", "rejected")).toBe(false);
  });
});