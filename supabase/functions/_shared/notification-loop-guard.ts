/**
 * Trava do laço `workspace_notifications` → push → `workspace_notifications`.
 *
 * A cadeia medida em produção em 02/12/2026:
 *
 *   INSERT em workspace_notifications
 *     → trigger trg_workspace_notification_push (AFTER INSERT)
 *     → enqueue_notification_push() → net.http_post /functions/v1/send-notification
 *     → send-notification gravava OUTRA linha em workspace_notifications
 *     → trigger de novo → para sempre
 *
 * O número prova a data da quebra: 8 a 12 linhas/dia entre 24/11 e 30/11 (o
 * dedupe de 4h de `connections-health-check` funcionando), 52.061 em 01/12 e
 * 21.946 só na primeira metade de 02/12 — 88 linhas por minuto, contínuas.
 *
 * `enqueue_notification_push()` é o ÚNICO chamador de `send-notification` no
 * repositório, e ele dispara DEPOIS que a linha já existe: o trigger é
 * `AFTER INSERT` naquela mesma linha. Logo a gravação dentro da edge é
 * vestigial — sobrou de quando o app a chamava direto — e é ela que fecha o
 * ciclo.
 *
 * A trava não desliga o push nem mexe no trigger (seria DDL): antes de gravar,
 * a edge procura a linha que o trigger acabou de criar e reaproveita o id.
 *
 * Por que a comparação é por prefixo: `enqueue_notification_push` envia
 * `left(_title, 500)` e `left(_message, 5000)`. Uma linha com título maior que
 * 500 chega truncada na edge e NÃO casaria numa igualdade simples — o laço
 * continuaria exatamente para as notificações mais longas.
 */

export const JANELA_LINHA_RECENTE_SEGUNDOS = 120;

/**
 * Marca que a linha foi gravada pela PRÓPRIA edge, e não por um emissor de
 * negócio. O trigger `trg_workspace_notification_push` ignora linha marcada,
 * então o ciclo trigger → push → INSERT → trigger fica impossível por
 * construção, sem depender da janela de tempo acima.
 *
 * Por que a janela não basta: `enqueue_notification_push()` entrega por
 * `net.http_post`, que é assíncrono. Se a fila do `pg_net` atrasar mais que
 * JANELA_LINHA_RECENTE_SEGUNDOS, a edge não acha a linha do trigger, grava
 * outra e o laço reinicia — e a fila atrasa justamente quando há enxurrada,
 * ou seja, no pior momento.
 */
export const CHAVE_ECO_DO_PUSH = "push_echo";

/** Devolve o metadata do payload com a marca de eco, preservando o resto. */
export function metadataComEcoDoPush(metadata: unknown): Record<string, unknown> {
  const base =
    metadata && typeof metadata === "object" && !Array.isArray(metadata)
      ? { ...(metadata as Record<string, unknown>) }
      : {};
  base[CHAVE_ECO_DO_PUSH] = true;
  return base;
}

export const TITULO_MAX = 500;
export const MENSAGEM_MAX = 5000;

export interface PayloadNotificacao {
  user_id: string;
  title: string;
  message: string;
  type?: string;
  category?: string;
}

export interface LinhaCandidata {
  id: string;
  title: string | null;
  message: string | null;
  type?: string | null;
  category?: string | null;
}

/**
 * Devolve o id da linha que o trigger acabou de gravar, ou null se nenhuma das
 * candidatas corresponde ao payload. Função pura: quem consulta o banco é a
 * edge; aqui fica a regra de correspondência, que é a parte sujeita a erro.
 */
export function encontrarLinhaJaGravada(
  payload: PayloadNotificacao,
  candidatas: readonly LinhaCandidata[],
): string | null {
  for (const linha of candidatas) {
    if ((linha.title ?? '').slice(0, TITULO_MAX) !== payload.title) continue;
    if ((linha.message ?? '').slice(0, MENSAGEM_MAX) !== payload.message) continue;
    // `type` e `category` têm default no schema da edge; só comparam quando a
    // linha traz valor, para não descartar candidata por campo ausente.
    if (linha.type != null && payload.type != null && linha.type !== payload.type) continue;
    if (linha.category != null && payload.category != null && linha.category !== payload.category) {
      continue;
    }
    return linha.id;
  }
  return null;
}

/** Início da janela de busca, em ISO, a partir de um instante dado. */
export function inicioDaJanela(agora: Date): string {
  return new Date(agora.getTime() - JANELA_LINHA_RECENTE_SEGUNDOS * 1000).toISOString();
}
