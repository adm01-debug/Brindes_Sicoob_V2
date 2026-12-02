import { assertEquals, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  CATEGORIA,
  DEDUPE_WINDOW_HOURS,
  agregarQuedasPorUsuario,
  incidentKeyDoDia,
  jaNotificado,
  montarNotificacao,
} from "./comparison-price-watcher-contract.ts";

Deno.test("agrega as quedas de um usuario numa unica notificacao", () => {
  // O defeito era este: 3 produtos em queda viravam 3 inserts para o MESMO
  // usuario, cada um com seu push.
  const porUsuario = agregarQuedasPorUsuario([
    { pid: "p1", pct: 10, usuarios: ["u1", "u2"] },
    { pid: "p2", pct: 20, usuarios: ["u1"] },
    { pid: "p3", pct: 7, usuarios: ["u1"] },
  ]);
  assertEquals(porUsuario.size, 2);
  assertEquals(porUsuario.get("u1")!.length, 3);
  assertEquals(porUsuario.get("u2")!.length, 1);
});

Deno.test("mensagem agregada cita a maior queda e o total", () => {
  const n = montarNotificacao([{ pid: "p1", pct: 7.4 }, { pid: "p2", pct: 21.6 }], 7);
  assertEquals(n.title, "Preços caíram em produtos comparados");
  assertEquals(
    n.message,
    "2 produtos comparados caíram de preço; a maior queda foi de 21.6% nos últimos 7 dias.",
  );
  assertEquals(n.maiores[0].pid, "p2");
  assertEquals(n.totalDrops, 2);
});

Deno.test("queda unica mantem o texto no singular", () => {
  const n = montarNotificacao([{ pid: "p1", pct: 6.25 }], 7);
  assertEquals(n.title, "Preço caiu em produto comparado");
  assertEquals(n.message, "Queda de 6.3% nos últimos 7 dias.");
});

Deno.test("corpo da notificacao nao cresce sem limite", () => {
  const muitas = Array.from({ length: 12 }, (_, i) => ({ pid: `p${i}`, pct: i + 1 }));
  const n = montarNotificacao(muitas, 7);
  assertEquals(n.maiores.length, 3);
  assertEquals(n.totalDrops, 12);
});

Deno.test("montarNotificacao recusa lista vazia em vez de inventar numero", () => {
  assertThrows(() => montarNotificacao([], 7));
});

Deno.test("a chave da ocorrencia muda com o dia", () => {
  assertEquals(incidentKeyDoDia(new Date("2026-12-02T05:40:00Z")), "comparison_drop:2026-12-02");
  assertEquals(incidentKeyDoDia(new Date("2026-12-03T05:40:00Z")), "comparison_drop:2026-12-03");
});

/** Cliente falso que grava os filtros aplicados e devolve o que o teste pedir. */
function clienteFalso(linhas: unknown[]) {
  const filtros: Array<[string, unknown]> = [];
  const builder: Record<string, unknown> = {};
  const encadeia = (nome: string) => (...args: unknown[]) => {
    filtros.push([nome, args]);
    return builder;
  };
  builder.select = encadeia("select");
  builder.eq = encadeia("eq");
  builder.gte = encadeia("gte");
  builder.filter = encadeia("filter");
  builder.limit = () => Promise.resolve({ data: linhas });
  return {
    filtros,
    client: { from: (t: string) => { filtros.push(["from", [t]]); return builder; } },
  };
}

Deno.test("dedupe consulta por usuario, category, janela e incident_key", async () => {
  const { filtros, client } = clienteFalso([]);
  const agora = new Date("2026-12-02T05:40:00Z");
  const repetiu = await jaNotificado(client as never, "u1", "comparison_drop:2026-12-02", agora);

  assertEquals(repetiu, false);
  assertEquals(filtros[0], ["from", ["workspace_notifications"]]);
  // O filtro por category nao e decorativo: sem ele a consulta varre
  // notificacao de outra origem.
  assertEquals(filtros[2], ["eq", ["user_id", "u1"]]);
  assertEquals(filtros[3], ["eq", ["category", CATEGORIA]]);
  const janela = new Date(agora.getTime() - DEDUPE_WINDOW_HOURS * 3600 * 1000).toISOString();
  assertEquals(filtros[4], ["gte", ["created_at", janela]]);
  assertEquals(filtros[5], ["filter", ["metadata->>incident_key", "eq", "comparison_drop:2026-12-02"]]);
});

Deno.test("segunda execucao no mesmo dia nao duplica", async () => {
  const { client } = clienteFalso([{ id: "n1" }]);
  const repetiu = await jaNotificado(client as never, "u1", "comparison_drop:2026-12-02", new Date("2026-12-02T23:00:00Z"));
  assertEquals(repetiu, true);
});
