/**
 * Destinos de notificação (`public.webhook_configs`) no `webhook-dispatcher`.
 *
 * `outbound_webhooks` é o canal global com tabela de entregas própria
 * (`webhook_deliveries`). `webhook_configs` é o canal cadastrado em
 * /admin/conexoes > Webhooks > Notificações: mesma lista de eventos, mesma
 * assinatura HMAC (`X-Signature-256`), mesma regra de circuit breaker, mas com
 * política de tentativas própria (`max_retries`, `retry_delay_seconds`) e uma
 * linha de `webhook_logs` por tentativa.
 *
 * Tudo o que depende de rede, banco ou segredo entra por `EntregaDeps`, para o
 * comportamento ser testável sem Deno.
 */
import {
  buildDeliveryBody,
  buildDeliveryHeaders,
  CIRCUIT_BREAKER_THRESHOLD,
} from "./dispatch-policy.ts";
import type { DecisaoDeAssinatura } from "../_shared/webhook-dispatcher-contract.ts";

/** Resposta do destino gravada no log: o suficiente para diagnosticar. */
export const LOG_RESPONSE_MAX_CHARS = 2048;
/** Payload acima disto vira um resumo no log (o destino recebe o original). */
export const LOG_PAYLOAD_MAX_CHARS = 16_384;
/** Espera máxima entre tentativas dentro de uma execução da edge. */
export const MAX_RETRY_WAIT_MS = 15_000;
/** Orçamento de espera somada: o corte da edge é de ~150 s. */
export const RETRY_WAIT_BUDGET_MS = 45_000;

export interface DestinoNotificacao {
  id: string;
  name: string;
  url: string;
  secret_ref: string | null;
  max_retries: number | null;
  retry_delay_seconds: number | null;
  is_active: boolean | null;
}

/** Colunas lidas pelo despachante; nunca inclui a coluna legada `secret`. */
export const COLUNAS_DESTINO =
  "id, name, url, secret_ref, max_retries, retry_delay_seconds, is_active";

export interface PlanoDeTentativas {
  attempts: number;
  delayMs: number;
}

/**
 * `max_retries` e `retry_delay_seconds` são o pedido do cadastro; a edge não
 * pode esperar minutos dentro de uma requisição. A espera cai para no máximo
 * `MAX_RETRY_WAIT_MS` e o número de retentativas para o que cabe em
 * `RETRY_WAIT_BUDGET_MS`. A UI mostra esse limite.
 */
export function planejarTentativas(
  maxRetries: number | null | undefined,
  retryDelaySeconds: number | null | undefined,
): PlanoDeTentativas {
  const pedido = Number.isFinite(Number(maxRetries)) ? Math.trunc(Number(maxRetries)) : 3;
  const retries = Math.max(0, Math.min(10, pedido));
  const segundos = Number.isFinite(Number(retryDelaySeconds)) ? Number(retryDelaySeconds) : 60;
  const delayMs = Math.max(0, Math.min(MAX_RETRY_WAIT_MS, Math.trunc(segundos * 1000)));
  const cabem = delayMs === 0 ? retries : Math.floor(RETRY_WAIT_BUDGET_MS / delayMs);
  return { attempts: 1 + Math.min(retries, cabem), delayMs };
}

export function truncarResposta(texto: string | null | undefined): string {
  const valor = texto ?? "";
  return valor.length > LOG_RESPONSE_MAX_CHARS
    ? valor.slice(0, LOG_RESPONSE_MAX_CHARS) + "…[truncado]"
    : valor;
}

/** Corpo enviado, em JSON, para o log; acima do teto grava só o resumo. */
export function payloadParaLog(corpoJson: string): unknown {
  if (corpoJson.length <= LOG_PAYLOAD_MAX_CHARS) {
    try {
      return JSON.parse(corpoJson);
    } catch {
      /* cai no resumo abaixo */
    }
  }
  return { truncado: true, tamanho_caracteres: corpoJson.length };
}

export interface LinhaDeLog {
  webhook_id: string;
  event_type: string;
  payload: unknown;
  status_code: number | null;
  response_body: string | null;
  success: boolean;
  attempt_number: number;
  duration_ms: number;
}

/** Estado do destino depois do registro atômico da entrega (função SQL). */
export interface RegistroDeEntrega {
  consecutive_failures: number;
  is_active: boolean;
  auto_disabled: boolean;
}

export interface BancoNotificacao {
  gravarLog(linha: LinhaDeLog): Promise<void>;
  /**
   * Conta a entrega e aplica o circuit breaker no banco, em um UPDATE atômico
   * (`registrar_entrega_webhook_config`). Ler o contador aqui e gravar a soma
   * perderia incrementos quando vários eventos chegam em paralelo. Devolve o
   * estado novo, ou `null` se o destino não existe mais ou o banco falhou.
   */
  registrarEntrega(id: string, sucesso: boolean, limite: number): Promise<RegistroDeEntrega | null>;
}

export interface RespostaExterna {
  status: number;
  ok: boolean;
  /** Texto da resposta já limitado pelo chamador. */
  texto: string;
}

export interface EntregaDeps {
  banco: BancoNotificacao;
  enviar(url: string, init: { method: "POST"; headers: Record<string, string>; body: string }): Promise<RespostaExterna>;
  resolverAssinatura(secretRef: string | null): Promise<DecisaoDeAssinatura>;
  assinar(corpo: string, segredo: string): Promise<string>;
  esperar(ms: number): Promise<void>;
  agora(): Date;
}

export interface ResultadoDestino {
  webhook_id: string;
  status: "success" | "failed";
  attempts: number;
  status_code: number | null;
  error?: string;
  consecutive_failures?: number;
  auto_disabled?: boolean;
}

export interface OpcoesDeEntrega {
  /** Teste manual: uma tentativa, loga, não mexe em contador nem no breaker. */
  teste?: boolean;
}

function mensagemDeErro(err: unknown): string {
  return err instanceof Error ? err.message : "Erro desconhecido";
}

async function gravarLogSemFalhar(deps: EntregaDeps, linha: LinhaDeLog) {
  try {
    await deps.banco.gravarLog(linha);
  } catch (err) {
    // Falha de log nunca desfaz nem repete uma entrega já feita.
    console.error("[webhook-dispatcher] falha ao gravar webhook_logs", mensagemDeErro(err));
  }
}

export async function entregarParaDestino(
  deps: EntregaDeps,
  destino: DestinoNotificacao,
  evento: string,
  payload: unknown,
  opcoes: OpcoesDeEntrega = {},
): Promise<ResultadoDestino> {
  const teste = Boolean(opcoes.teste);
  const corpo = buildDeliveryBody({ event: evento, payload, timestamp: deps.agora().toISOString(), testMode: teste });
  const payloadLog = payloadParaLog(corpo);
  const plano = teste ? { attempts: 1, delayMs: 0 } : planejarTentativas(destino.max_retries, destino.retry_delay_seconds);

  let sucesso = false;
  let tentativa = 0;
  let ultimoStatus: number | null = null;
  let ultimoErro: string | undefined;

  const assinatura = await deps.resolverAssinatura(destino.secret_ref);
  if (assinatura.erro) {
    // Tentar de novo não faz o segredo aparecer: registra e não entrega sem assinatura.
    tentativa = 1;
    ultimoErro = assinatura.erro;
    await gravarLogSemFalhar(deps, {
      webhook_id: destino.id,
      event_type: evento,
      payload: payloadLog,
      status_code: null,
      response_body: truncarResposta(assinatura.erro),
      success: false,
      attempt_number: 1,
      duration_ms: 0,
    });
  } else {
    while (tentativa < plano.attempts && !sucesso) {
      tentativa += 1;
      const inicio = Date.now();
      const headers = buildDeliveryHeaders({ event: evento, webhookId: destino.id, attempt: tentativa, testMode: teste });
      if (assinatura.segredo) {
        headers["X-Signature-256"] = "sha256=" + await deps.assinar(corpo, assinatura.segredo);
      }
      try {
        const resposta = await deps.enviar(destino.url, { method: "POST", headers, body: corpo });
        ultimoStatus = resposta.status;
        ultimoErro = resposta.ok ? undefined : `HTTP ${resposta.status}`;
        sucesso = resposta.ok;
        await gravarLogSemFalhar(deps, {
          webhook_id: destino.id,
          event_type: evento,
          payload: payloadLog,
          status_code: resposta.status,
          response_body: truncarResposta(resposta.texto),
          success: resposta.ok,
          attempt_number: tentativa,
          duration_ms: Date.now() - inicio,
        });
      } catch (err) {
        ultimoStatus = null;
        ultimoErro = mensagemDeErro(err);
        await gravarLogSemFalhar(deps, {
          webhook_id: destino.id,
          event_type: evento,
          payload: payloadLog,
          status_code: null,
          response_body: truncarResposta(ultimoErro),
          success: false,
          attempt_number: tentativa,
          duration_ms: Date.now() - inicio,
        });
      }
      if (!sucesso && tentativa < plano.attempts) await deps.esperar(plano.delayMs);
    }
  }

  const resultado: ResultadoDestino = {
    webhook_id: destino.id,
    status: sucesso ? "success" : "failed",
    attempts: tentativa,
    status_code: ultimoStatus,
  };
  if (!sucesso && ultimoErro) resultado.error = ultimoErro;
  if (teste) return resultado;

  const registro = await deps.banco.registrarEntrega(destino.id, sucesso, CIRCUIT_BREAKER_THRESHOLD);
  if (sucesso) {
    resultado.consecutive_failures = 0;
    return resultado;
  }
  if (registro) {
    resultado.consecutive_failures = registro.consecutive_failures;
    resultado.auto_disabled = registro.auto_disabled;
  }
  return resultado;
}

export interface LeituraDeDestinos {
  /** Destinos ativos inscritos no evento. */
  ativosDoEvento(evento: string): Promise<DestinoNotificacao[]>;
}

/**
 * Entrega o evento a todos os destinos ativos inscritos nele, em paralelo. Um
 * destino lento ou quebrado não atrasa nem derruba os outros, e erro aqui nunca
 * se propaga para o despacho dos `outbound_webhooks`.
 */
export async function despacharParaDestinos(
  deps: EntregaDeps,
  leitura: LeituraDeDestinos,
  evento: string,
  payload: unknown,
): Promise<ResultadoDestino[]> {
  let destinos: DestinoNotificacao[];
  try {
    destinos = await leitura.ativosDoEvento(evento);
  } catch (err) {
    console.error("[webhook-dispatcher] falha ao ler webhook_configs", mensagemDeErro(err));
    return [];
  }
  const resultados = await Promise.allSettled(
    destinos.map((destino) => entregarParaDestino(deps, destino, evento, payload)),
  );
  return resultados.map((r, i) => {
    if (r.status === "fulfilled") return r.value;
    return {
      webhook_id: destinos[i]?.id ?? "desconhecido",
      status: "failed" as const,
      attempts: 0,
      status_code: null,
      error: mensagemDeErro(r.reason),
    };
  });
}
