import { assertEquals } from "jsr:@std/assert@1";
import { avaliarVerificacao, linhaDoHistorico, LIMITE_ERROS } from "./verificacao.ts";

const base = { trigger: "cron" as const, triggeredBy: null };

Deno.test("sem erros nao alerta, mas grava a execucao", () => {
  const r = avaliarVerificacao({ ...base, errorCount: 0 });
  assertEquals(r.deveAlertar, false);
  const linha = linhaDoHistorico(r, 0);
  assertEquals(linha.error_count, 0);
  assertEquals(linha.alerted, false);
  assertEquals(linha.error_message, null);
});

Deno.test("abaixo do limite nao alerta", () => {
  const r = avaliarVerificacao({ ...base, errorCount: LIMITE_ERROS - 1 });
  assertEquals(r.deveAlertar, false);
});

Deno.test("no limite exato alerta", () => {
  const r = avaliarVerificacao({ ...base, errorCount: LIMITE_ERROS });
  assertEquals(r.deveAlertar, true);
});

Deno.test("falha ao ler a telemetria vira linha com error_message e nao alerta", () => {
  const r = avaliarVerificacao({ ...base, errorCount: null, falhaTelemetria: "timeout" });
  assertEquals(r.deveAlertar, false);
  const linha = linhaDoHistorico(r, 0);
  assertEquals(linha.error_message, "timeout");
  assertEquals(linha.error_count, 0);
});

Deno.test("alerted so quando o aviso realmente saiu", () => {
  const r = avaliarVerificacao({ ...base, errorCount: 50 });
  assertEquals(linhaDoHistorico(r, 0).alerted, false);
  assertEquals(linhaDoHistorico(r, 3), { ...linhaDoHistorico(r, 3), alerted: true, notified_count: 3 });
});

Deno.test("manual preserva quem clicou; cron nao", () => {
  const manual = avaliarVerificacao({ trigger: "manual", triggeredBy: "abc", errorCount: 1 });
  assertEquals(manual.triggeredBy, "abc");
  const cron = avaliarVerificacao({ ...base, triggeredBy: "abc", errorCount: 1 });
  assertEquals(cron.triggeredBy, null);
});

Deno.test("contagem negativa ou nula vira zero", () => {
  assertEquals(avaliarVerificacao({ ...base, errorCount: null }).errorCount, 0);
  assertEquals(avaliarVerificacao({ ...base, errorCount: -5 }).errorCount, 0);
});
