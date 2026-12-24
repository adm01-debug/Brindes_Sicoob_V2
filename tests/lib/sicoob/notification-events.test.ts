import { describe, expect, it } from "vitest";

import {
  EVENT_DEFINITIONS,
  SICOOB_NOTIFICATION_EVENTS,
  artDecided,
  artPendingDecision,
  documentAvailable,
  incidentOpened,
  incidentTransitionDraft,
  shipmentStatusChanged,
} from "@/lib/sicoob/notification-events";

const pedido = "9f1c2b7a-0000-4000-8000-000000000001";

describe("catalogo de eventos SIC-114", () => {
  it("todo evento tem definicao, tipo valido e ao menos um canal", () => {
    for (const event of SICOOB_NOTIFICATION_EVENTS) {
      const def = EVENT_DEFINITIONS[event];
      expect(def, event).toBeDefined();
      expect(["info", "success", "warning", "error"]).toContain(def.type);
      expect(def.channels.length).toBeGreaterThan(0);
    }
  });

  it("ocorrencia aberta nao manda e-mail: o destinatario do e-mail e o cooperado", () => {
    const draft = incidentOpened({ orderId: pedido, category: "avaria", protocol: "OC-12" });
    expect(draft.channels).toEqual(["in_app"]);
    expect(draft.message).toContain("OC-12");
    expect(draft.priority).toBe(10);
  });

  it("remessa so avisa em transito e entregue", () => {
    expect(shipmentStatusChanged({ orderId: pedido, status: "pending" })).toBeNull();
    expect(shipmentStatusChanged({ orderId: pedido, status: "cancelado" })).toBeNull();

    const emTransito = shipmentStatusChanged({ orderId: pedido, status: "in_transit", carrier: "Rodonaves" });
    expect(emTransito?.title).toBe("Remessa em trânsito");
    expect(emTransito?.message).toContain("Rodonaves");

    expect(shipmentStatusChanged({ orderId: pedido, status: "delivered" })?.type).toBe("success");
  });

  it("transicao de ocorrencia sem interesse nao gera aviso", () => {
    expect(incidentTransitionDraft({ orderId: pedido, toStatus: "em_analise", categoria: "avaria" })).toBeNull();
    expect(incidentTransitionDraft({ orderId: pedido, toStatus: "aguardando_cooperado", categoria: "avaria" })).toBeNull();
  });

  it("abertura, reabertura e desfecho geram aviso com o tipo certo", () => {
    expect(incidentTransitionDraft({ orderId: pedido, toStatus: "aberta", categoria: "falta" })?.title).toBe(
      "Ocorrência aberta",
    );
    expect(incidentTransitionDraft({ orderId: pedido, toStatus: "reaberta", categoria: "falta" })?.title).toBe(
      "Ocorrência aberta",
    );

    const resolvida = incidentTransitionDraft({
      orderId: pedido,
      toStatus: "resolvida",
      categoria: "falta",
      solucao: "reposicao",
    });
    expect(resolvida?.message).toContain("reposição");

    const recusada = incidentTransitionDraft({ orderId: pedido, toStatus: "recusada", categoria: "falta" });
    expect(recusada?.title).toBe("Ocorrência recusada");
  });

  it("arte avisa ao entrar em revisao e ao ser decidida", () => {
    const pendente = artPendingDecision({ orderId: pedido, artName: "caneca.pdf" });
    expect(pendente.type).toBe("warning");
    expect(pendente.message).toContain("caneca.pdf");

    const aprovada = artDecided({ orderId: pedido, artName: "caneca.pdf", approved: true });
    expect(aprovada.type).toBe("success");

    const recusada = artDecided({ orderId: pedido, artName: "caneca.pdf", approved: false, reason: "cor errada" });
    expect(recusada.message).toContain("cor errada");
  });

  it("todo aviso aponta para o pedido de origem", () => {
    const drafts = [
      artPendingDecision({ orderId: pedido, artName: "a.pdf" }),
      documentAvailable({ orderId: pedido, documentName: "NF.pdf", docId: "doc-1" }),
      incidentOpened({ orderId: pedido, category: "avaria" }),
    ];
    for (const draft of drafts) {
      expect(draft.action_url).toContain(pedido);
      expect(draft.source_entity_type).toBeTruthy();
    }
  });
});
