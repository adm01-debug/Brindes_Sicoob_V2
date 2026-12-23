import { describe, expect, it } from "vitest";
import {
  INCIDENT_STATUSES,
  transicoesPermitidas,
  type IncidentStatus,
} from "@/services/sicoob/incidentService";

// Espelho do CASE `v_permitido` de `sicoob_transition_order_incident`
// (supabase/migrations/20261210120000_plb27_ocorrencias_de_pedido.sql).
// Se o servidor mudar e a tela nao, este teste quebra.
const ESPERADO: Record<IncidentStatus, IncidentStatus[]> = {
  aberta: ["em_analise", "recusada"],
  reaberta: ["em_analise", "recusada"],
  em_analise: ["aguardando_cooperado", "resolvida", "recusada"],
  aguardando_cooperado: ["em_analise", "resolvida", "recusada"],
  resolvida: ["reaberta"],
  recusada: ["reaberta"],
};

describe("transicoesPermitidas", () => {
  it("cobre todos os status do dominio", () => {
    expect([...INCIDENT_STATUSES].sort()).toEqual(Object.keys(ESPERADO).sort());
  });

  it.each(INCIDENT_STATUSES)("espelha o servidor para %s", (status) => {
    expect([...transicoesPermitidas(status)].sort()).toEqual([...ESPERADO[status]].sort());
  });

  it("resolvida e recusada so saem por reabertura", () => {
    for (const terminal of ["resolvida", "recusada"] as const) {
      expect(transicoesPermitidas(terminal)).toEqual(["reaberta"]);
    }
  });
});
