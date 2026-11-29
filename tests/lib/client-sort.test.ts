/**
 * FE-100 — o dropdown "Ordenar por" da tela de clientes nao tinha handler: os
 * quatro criterios eram texto morto e a lista sempre saia na ordem do CRM.
 */
import { describe, it, expect } from "vitest";
import { sortClients, CLIENT_SORT_LABELS } from "@/lib/crm/client-sort";

const CLIENTES = [
  { id: "1", nome_fantasia: "Zebra Brindes", created_at: "2026-01-10", total_compras: 500, ultima_compra: "2026-05-01" },
  { id: "2", nome_fantasia: "Alfa Corp", created_at: "2026-03-10", total_compras: 5000, ultima_compra: "2026-02-01" },
  { id: "3", razao_social: "beta Ltda", created_at: "2026-02-10", total_compras: null, ultima_compra: null },
];

describe("sortClients (FE-100)", () => {
  it("ordena por nome usando razao_social quando falta nome_fantasia", () => {
    expect(sortClients(CLIENTES, "name").map((c) => c.id)).toEqual(["2", "3", "1"]);
  });

  it("ordena por data de cadastro, mais recente primeiro", () => {
    expect(sortClients(CLIENTES, "created").map((c) => c.id)).toEqual(["2", "3", "1"]);
  });

  it("ordena por volume de compras", () => {
    expect(sortClients(CLIENTES, "volume").map((c) => c.id)).toEqual(["2", "1", "3"]);
  });

  it("ordena por ultimo pedido", () => {
    expect(sortClients(CLIENTES, "lastOrder").map((c) => c.id)).toEqual(["1", "2", "3"]);
  });

  it("nao muta o array original", () => {
    const copia = [...CLIENTES];
    sortClients(CLIENTES, "volume");
    expect(CLIENTES).toEqual(copia);
  });

  it("todos os criterios exibidos no menu tem rotulo", () => {
    expect(Object.keys(CLIENT_SORT_LABELS)).toEqual(["name", "created", "volume", "lastOrder"]);
  });
});