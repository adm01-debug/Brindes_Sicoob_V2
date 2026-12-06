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

/** Instante UTC de uma hora de BRASILIA (UTC-3). O runtime roda em UTC, entao
 * montar com `new Date(..., hora, ...)` so acertava por coincidencia em CI. */
function as(hora: number, minuto = 0): Date {
  return new Date(Date.UTC(2026, 10, 30, hora + 3, minuto, 0, 0));
}

/** Le a hora/dia no fuso de Brasilia: `getHours()` devolve a hora do runtime
 * (UTC no CI), o que fazia estes testes dependerem do fuso da maquina. */
function horaBrasilia(d: Date): { hora: number; dia: number } {
  const p = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const v = (t: string) => Number(p.find((x) => x.type === t)?.value ?? 0);
  return { hora: v("hour"), dia: v("day") };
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
  assertEquals(horaBrasilia(fim).hora, 8);
  assertEquals(horaBrasilia(fim).dia, 1); // 30/11 23h -> 01/12 08h
});

Deno.test("resumo diario agendado para as 8h do dia seguinte", () => {
  const quando = proximoResumo("daily", as(14));
  assertEquals(horaBrasilia(quando).hora, 8);
  assertEquals(horaBrasilia(quando).dia, 1);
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

Deno.test("DND usa a hora de Brasilia, nao a do servidor (UTC)", () => {
  const prefs = { dnd_enabled: true, dnd_start: "22:00", dnd_end: "08:00" };
  // 21:00 de Brasilia = 00:00 UTC do dia seguinte.
  assertEquals(dentroDoDnd(prefs, new Date(Date.UTC(2026, 11, 1, 0, 0, 0))), false);
  // 22:00 de Brasilia = 01:00 UTC: ja silenciado.
  assertEquals(dentroDoDnd(prefs, new Date(Date.UTC(2026, 11, 1, 1, 0, 0))), true);
  // 07:59 de Brasilia = 10:59 UTC: ainda dentro da janela.
  assertEquals(dentroDoDnd(prefs, new Date(Date.UTC(2026, 11, 1, 10, 59, 0))), true);
  // 08:01 de Brasilia = 11:01 UTC: liberado (o limite 08:00 e inclusivo).
  assertEquals(dentroDoDnd(prefs, new Date(Date.UTC(2026, 11, 1, 11, 1, 0))), false);
});

Deno.test("fim do DND devolve 08:00 de Brasilia (11:00 UTC)", () => {
  const fim = fimDoDnd(
    { dnd_enabled: true, dnd_end: "08:00" },
    new Date(Date.UTC(2026, 11, 1, 1, 0, 0)),
  );
  assertEquals(fim.toISOString(), "2026-12-01T11:00:00.000Z");
});

Deno.test("resumo diario vence as 08:00 de Brasilia", () => {
  const quando = proximoResumo(
    "daily",
    new Date(Date.UTC(2026, 11, 1, 1, 0, 0)),
  );
  assertEquals(quando.toISOString(), "2026-12-01T11:00:00.000Z");
});
