/**
 * ADM-27: preferências (canal, DND, resumo) nunca eram aplicadas.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  canaisHabilitados,
  dentroDoDnd,
  fimDoDnd,
  proximoResumo,
  rotearNotificacao,
} from "./notification-channels.ts";
import { processarFila, type RunnerDeps } from "./queue-runner.ts";

function as(hora: number, minuto = 0): Date {
  return new Date(2026, 10, 30, hora, minuto, 0, 0);
}

Deno.test("canal padrao entrega app e e-mail quando nao ha preferencias", () => {
  assertEquals(canaisHabilitados(null), ["app", "email"]);
});

Deno.test("canais respeitam as chaves habilitadas", () => {
  assertEquals(
    canaisHabilitados({ email_enabled: true, whatsapp_enabled: false }),
    ["app", "email"],
  );
  assertEquals(
    canaisHabilitados({ email_enabled: false, whatsapp_enabled: false }),
    ["app"],
  );
});

Deno.test("DND atravessa a meia-noite", () => {
  const prefs = { dnd_enabled: true, dnd_start: "22:00", dnd_end: "08:00" };
  assertEquals(dentroDoDnd(prefs, as(23)), true);
  assertEquals(dentroDoDnd(prefs, as(3)), true);
  assertEquals(dentroDoDnd(prefs, as(12)), false);
});

Deno.test("DND desabilitado nunca bloqueia", () => {
  assertEquals(dentroDoDnd({ dnd_enabled: false }, as(23)), false);
});

Deno.test("fim do DND cai no horario de termino", () => {
  const fim = fimDoDnd({ dnd_enabled: true, dnd_end: "08:00" }, as(23));
  assertEquals(fim.getHours(), 8);
  assertEquals(fim.getDate(), 1); // 30/11 23h → 01/12 08h
});

Deno.test("resumo diario agendado para as 8h do dia seguinte", () => {
  const quando = proximoResumo("daily", as(14));
  assertEquals(quando.getHours(), 8);
  assertEquals(quando.getDate(), 1);
});

Deno.test("roteamento prioriza DND, depois resumo, depois imediato", () => {
  assertEquals(
    rotearNotificacao({ dnd_enabled: true, dnd_start: "22:00", dnd_end: "08:00" }, as(23)).tipo,
    "agendado",
  );
  assertEquals(rotearNotificacao({ digest_enabled: true }, as(12)).tipo, "resumo");
  assertEquals(rotearNotificacao({}, as(12)).tipo, "imediato");
});

function depsFake(overrides: Partial<RunnerDeps> = {}) {
  const marcas: string[] = [];
  const base: RunnerDeps = {
    resendKey: undefined,
    buscarVencidas: async () => [{ id: "s1", user_id: "u1", payload: { id: "n1", title: "T", message: "M" } }],
    buscarDigests: async () => [{ id: "d1", user_id: "u1", subject: null, content_data: [{ id: "n2", title: "T2", message: "M2" }] }],
    buscarPreferencias: async () => ({ email_enabled: true }),
    buscarEmail: async () => "user@example.com",
    inserirNoApp: async () => {},
    marcarAgendada: async (id, status) => { marcas.push(`agendada:${id}:${status}`); },
    marcarDigest: async (id, status) => { marcas.push(`digest:${id}:${status}`); },
    logar: async () => {},
    ...overrides,
  };
  return { deps: base, marcas };
}

Deno.test("fila despacha agendada e digest, gravando no app mesmo sem Resend", async () => {
  const { deps, marcas } = depsFake();
  const resultado = await processarFila(deps);
  assertEquals(resultado.agendadasEnviadas, 1);
  assertEquals(resultado.digestsEnviados, 1);
  assertEquals(resultado.falhas, 0);
  assertEquals(marcas.includes("agendada:s1:sent"), true);
  assertEquals(marcas.includes("digest:d1:sent"), true);
});

Deno.test("usuario que desativou e-mail nao recebe e-mail mas ve no app", async () => {
  let enviou = 0;
  let notificouApp = 0;
  const { deps, marcas } = depsFake({
    resendKey: "chave",
    buscarPreferencias: async () => ({ email_enabled: false }),
    inserirNoApp: async () => { notificouApp++; },
    fetcher: (async () => { enviou++; return new Response("{}", { status: 200 }); }) as typeof fetch,
  });
  await processarFila(deps);
  assertEquals(enviou, 0);
  assertEquals(notificouApp, 2);
  assertEquals(marcas.length, 2);
});

Deno.test("falha do provedor marca como failed e conta falha", async () => {
  const { deps, marcas } = depsFake({
    resendKey: "chave",
    buscarDigests: async () => [],
    fetcher: (async () => new Response("erro", { status: 500 })) as typeof fetch,
  });
  const resultado = await processarFila(deps);
  assertEquals(resultado.falhas, 1);
  assertEquals(marcas.includes("agendada:s1:failed"), true);
});
