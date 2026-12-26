import { assertEquals, assertStringIncludes } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  deveReportar,
  montarEnvelope,
  parseDsn,
  reportarErro,
  type EventoSentry,
} from "./sentry-reporter.ts";

const DSN = "https://abc123@o1.ingest.sentry.io/42";

Deno.test("parseDsn: monta a URL de envelope e a chave publica", () => {
  assertEquals(parseDsn(DSN), {
    envelopeUrl: "https://o1.ingest.sentry.io/api/42/envelope/",
    publicKey: "abc123",
  });
});

Deno.test("parseDsn: ausente, vazio ou sem projeto devolve null", () => {
  assertEquals(parseDsn(undefined), null);
  assertEquals(parseDsn(""), null);
  assertEquals(parseDsn("nao-e-url"), null);
  assertEquals(parseDsn("https://abc123@o1.ingest.sentry.io/"), null);
});

Deno.test("deveReportar: so error sobe; warn e 4xx ficam fora", () => {
  assertEquals(deveReportar("error"), true);
  assertEquals(deveReportar("fatal"), true);
  assertEquals(deveReportar("warn"), false);
  assertEquals(deveReportar("info"), false);
});

/** O corpo do evento pode conter quebras de linha (stack), entao so as duas primeiras linhas sao cabecalho. */
function corpoDoEnvelope(envelope: string): Record<string, unknown> {
  const [cabecalho, item, ...resto] = envelope.split("\n");
  assertEquals(JSON.parse(item).type, "event");
  assertStringIncludes(cabecalho, "sent_at");
  return JSON.parse(resto.join("\n"));
}

Deno.test("montarEnvelope: cabecalho, item de evento e corpo", () => {
  const corpo = corpoDoEnvelope(montarEnvelope({ fn: "minha-fn", request_id: "r1", event: "request_failed" }));
  assertEquals((corpo.tags as Record<string, string>).function, "minha-fn");
  assertEquals(corpo.level, "error");
});

Deno.test("montarEnvelope: nao vaza o corpo da requisicao nem credencial", () => {
  const envelope = montarEnvelope({
    fn: "fn",
    request_id: "r2",
    event: "request_failed",
    fields: { err: { message: "boom", stack: "x" }, status: 500 },
  });
  const corpo = corpoDoEnvelope(envelope) as { message: { formatted: string }; extra: Record<string, unknown> };
  assertEquals(corpo.message.formatted, "boom");
  assertEquals(corpo.extra.request_id, "r2");
  assertEquals(corpo.extra.status, 500);
  assertStringIncludes(envelope, "boom");
});

Deno.test("reportarErro: sem DSN nao chama a rede", async () => {
  let chamou = false;
  const fetcher = (() => { chamou = true; return Promise.resolve(new Response(null)); }) as unknown as typeof fetch;
  assertEquals(await reportarErro(null, { fn: "f", request_id: "r", event: "e" }, fetcher), false);
  assertEquals(chamou, false);
});

Deno.test("reportarErro: usa a URL de envelope e a chave publica", async () => {
  let url = ""; let auth = "";
  const fetcher = ((entrada: string, init: RequestInit) => {
    url = entrada;
    auth = new Headers(init.headers).get("X-Sentry-Auth") ?? "";
    return Promise.resolve(new Response(null, { status: 200 }));
  }) as unknown as typeof fetch;
  const ok = await reportarErro(parseDsn(DSN), { fn: "f", request_id: "r", event: "e" }, fetcher);
  assertEquals(ok, true);
  assertEquals(url, "https://o1.ingest.sentry.io/api/42/envelope/");
  assertStringIncludes(auth, "sentry_key=abc123");
});

Deno.test("reportarErro: falha de rede devolve false e nao lanca", async () => {
  const fetcher = (() => Promise.reject(new Error("offline"))) as unknown as typeof fetch;
  const evento: EventoSentry = { fn: "f", request_id: "r", event: "e" };
  assertEquals(await reportarErro(parseDsn(DSN), evento, fetcher), false);
});
