/**
 * EDG-44 — alerta de falha das Edge Functions no Sentry.
 *
 * As edges já emitem uma linha JSON por erro via `structured-logger` (o
 * `log.error("request_failed")` de `withStructuredLogging`), mas nada observava
 * essas linhas: falha de integração só era descoberta pelo cliente.
 *
 * Este módulo recebe o mesmo evento que virou linha de log e o repassa ao
 * Sentry pela API de envelope, que é só `fetch` — sem SDK, sem dependência.
 *
 * Regras que não podem ser quebradas:
 *  - sem `SENTRY_DSN` = desligado, e nunca lança: observabilidade que derruba a
 *    requisição é pior que observabilidade nenhuma;
 *  - só `error`/`fatal` são reportados; `warn` é ruído de 4xx e ficaria caro;
 *  - credencial não sai: o DSN vira a URL do envelope e o `sentry_key` publica a
 *    chave só no caminho, e nenhum header/env é copiado para o evento;
 *  - o corpo do evento leva apenas os campos que o logger escolheu logar, nunca
 *    o corpo da requisição.
 *
 * O DSN tem o formato `https://<public_key>@<host>/<project_id>`.
 */

export interface DsnSentry {
  envelopeUrl: string;
  publicKey: string;
}

export interface EventoSentry {
  fn: string;
  request_id: string;
  event: string;
  /** Campos da linha de log; `err`/`error` já vêm serializados. */
  fields?: Record<string, unknown>;
  ts?: string;
}

/** Ambiente do processo; injetado para que `montarEnvelope` continue pura. */
export interface AmbienteSentry {
  release?: string;
  environment?: string;
}

export function ambienteDoProcesso(): AmbienteSentry {
  return {
    release: lerEnv("SENTRY_RELEASE") ?? undefined,
    environment: lerEnv("SENTRY_ENVIRONMENT") ?? "production",
  };
}

/** `Deno.env` exige `--allow-env`; um runtime sem permissão não pode calar o reporte. */
function lerEnv(chave: string): string | null {
  try {
    return Deno.env.get(chave) ?? null;
  } catch {
    return null;
  }
}

const TIMEOUT_MS = 3_000;

/** `null` quando o DSN está ausente ou malformado — nunca lança. */
export function parseDsn(valor: string | undefined | null): DsnSentry | null {
  if (!valor) return null;
  try {
    const url = new URL(valor.trim());
    const publicKey = url.username;
    const projectId = url.pathname.replace(/^\/+/, "");
    if (!publicKey || !projectId) return null;
    return {
      envelopeUrl: `${url.protocol}//${url.host}/api/${projectId}/envelope/`,
      publicKey,
    };
  } catch {
    return null;
  }
}

/** Só `error` sobe para o Sentry: `warn` é 4xx esperado e viraria ruído. */
export function deveReportar(nivel: string): boolean {
  return nivel === "error" || nivel === "fatal";
}

/** O Sentry exige o mesmo `event_id` no cabeçalho do envelope e no corpo. */
function eventoId(evento: EventoSentry): string {
  const semente = `${evento.fn}|${evento.request_id}|${evento.event}|${evento.ts ?? ""}`;
  let hash = 0;
  for (let i = 0; i < semente.length; i++) hash = (hash * 31 + semente.charCodeAt(i)) | 0;
  return (hash >>> 0).toString(16).padStart(8, "0").repeat(4);
}

function eventoDoSentry(evento: EventoSentry, ambiente: AmbienteSentry): Record<string, unknown> {
  const campos = evento.fields ?? {};
  const erro = (campos.err ?? campos.error) as Record<string, unknown> | undefined;
  const mensagem = typeof erro?.message === "string"
    ? erro.message
    : `${evento.fn}: ${evento.event}`;

  const extra: Record<string, unknown> = {};
  for (const [chave, valor] of Object.entries(campos)) {
    if (chave === "err" || chave === "error") continue;
    extra[chave] = valor;
  }
  if (erro) extra.erro_original = erro;

  return {
    event_id: eventoId(evento),
    timestamp: evento.ts ?? new Date().toISOString(),
    platform: "javascript",
    level: "error",
    logger: "edge-function",
    release: ambiente.release,
    environment: ambiente.environment ?? "production",
    tags: {
      function: evento.fn,
      evento: evento.event,
    },
    message: { formatted: mensagem },
    extra: { ...extra, request_id: evento.request_id },
  };
}

/** Envelope do Sentry: cabeçalho JSON, item de evento e corpo do evento. */
export function montarEnvelope(
  evento: EventoSentry,
  ambiente: AmbienteSentry = {},
): string {
  const cabecalho = JSON.stringify({
    event_id: eventoId(evento),
    sent_at: new Date().toISOString(),
  });
  const item = JSON.stringify({ type: "event", content_type: "application/json" });
  return `${cabecalho}\n${item}\n${JSON.stringify(eventoDoSentry(evento, ambiente))}`;
}

export type Fetcher = typeof fetch;

/**
 * Reporta um evento. Retorna `false` quando desligado, silencioso ou com erro —
 * o chamador não precisa (e não deve) tratar falha de observabilidade.
 */
export async function reportarErro(
  dsn: DsnSentry | null,
  evento: EventoSentry,
  fetcher: Fetcher = fetch,
  timeoutMs: number = TIMEOUT_MS,
): Promise<boolean> {
  if (!dsn) return false;
  try {
    const resposta = await fetcher(dsn.envelopeUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-sentry-envelope",
        "X-Sentry-Auth": `Sentry sentry_version=7, sentry_client=promo-edge/1.0, sentry_key=${dsn.publicKey}`,
      },
      body: montarEnvelope(evento, ambienteDoProcesso()),
      signal: AbortSignal.timeout(timeoutMs),
    });
    return resposta.ok;
  } catch (erro) {
    console.error("[sentry-reporter] falha ao reportar", erro);
    return false;
  }
}

let dsnEmCache: DsnSentry | null | undefined;

/** DSN do ambiente, lido uma vez por instância. */
export function dsnDoAmbiente(): DsnSentry | null {
  if (dsnEmCache === undefined) dsnEmCache = parseDsn(lerEnv("SENTRY_DSN"));
  return dsnEmCache;
}
