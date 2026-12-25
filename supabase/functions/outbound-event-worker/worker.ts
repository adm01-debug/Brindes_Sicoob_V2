/**
 * EDG-18: nucleo do worker de eventos de saida.
 *
 * A fila (`outbound_event_queue`) existe para que a transacao comercial nao
 * espere HTTP. Aqui a decisao e pura — o handler so liga as pecas — para que a
 * classificacao de falha e o texto de erro tenham teste sem subir servidor.
 */

export interface EventoDaFila {
  id: string;
  event: string;
  payload: unknown;
  attempts: number;
  max_attempts: number;
}

export type ResultadoEntrega =
  | { ok: true; status: number }
  | { ok: false; status: number; definitive: boolean; error: string };

/**
 * Classifica a resposta do `webhook-dispatcher`.
 *
 * 4xx e definitivo: o destino recusou o contrato e reenviar o mesmo corpo
 * produziria o mesmo erro, queimando as tentativas. 5xx e rede sao transitorios.
 * 401/403 tambem sao definitivos por outro motivo: o segredo esta errado, e
 * retentar nao conserta credencial.
 */
export function classificarResposta(status: number, corpo: string): ResultadoEntrega {
  const texto = (corpo ?? "").slice(0, 500);
  if (status >= 200 && status < 300) {
    return { ok: true, status };
  }
  const definitivo = status >= 400 && status < 500;
  return {
    ok: false,
    status,
    definitive: definitivo,
    error: `webhook-dispatcher ${status}${texto ? `: ${texto}` : ""}`,
  };
}

/** Falha de rede nao tem status; o evento volta para a fila. */
export function classificarExcecao(erro: unknown): ResultadoEntrega {
  const mensagem = erro instanceof Error ? erro.message : "falha_desconhecida";
  return { ok: false, status: 0, definitive: false, error: mensagem.slice(0, 500) };
}

/**
 * Corpo enviado ao `webhook-dispatcher`. A procedencia (qual linha da fila)
 * viaja junto para que o log do dispatcher permita rastrear a origem.
 */
export function montarCorpo(evento: EventoDaFila): string {
  return JSON.stringify({
    event: evento.event,
    payload: evento.payload ?? {},
    origin: { fila: "outbound_event_queue", id: evento.id, tentativa: evento.attempts },
  });
}

/** Resumo do lote, para o log de cada execucao da cron. */
export function resumirLote(resultados: ResultadoEntrega[]): {
  total: number;
  entregues: number;
  adiados: number;
  definitivos: number;
} {
  return {
    total: resultados.length,
    entregues: resultados.filter((r) => r.ok).length,
    adiados: resultados.filter((r) => !r.ok && !r.definitive).length,
    definitivos: resultados.filter((r) => !r.ok && r.definitive).length,
  };
}
