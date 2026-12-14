/**
 * ADM-28: valores de `notification_logs.status` gravados pelas edges.
 * `send-notification` e `process-queue` gravam `success`/`failed`/`error`;
 * `dispatch-notification-queue` repassa o status da entrega (`sent`, `failed`).
 * O painel ja comparou com `delivered`, que nenhuma edge grava — por isso a
 * taxa aparecia como "Sem dados" mesmo com envios registrados.
 */
export const DELIVERED_LOG_STATUSES = ["success", "sent", "delivered"] as const;

const delivered = new Set<string>(DELIVERED_LOG_STATUSES);

export function isDeliveredLogStatus(status: string | null | undefined): boolean {
  return !!status && delivered.has(status.trim().toLowerCase());
}

export function isFailedLogStatus(status: string | null | undefined): boolean {
  const normalizado = status?.trim().toLowerCase();
  return normalizado === "failed" || normalizado === "error";
}

export interface NotificationLogLike {
  status: string;
}

/** Taxa de entrega real dos logs carregados; `null` quando nada foi registrado. */
export function notificationSuccessRate(logs: readonly NotificationLogLike[]): { delivered: number; failed: number; total: number; pct: number | null } {
  const entregues = logs.filter((item) => isDeliveredLogStatus(item.status)).length;
  const falhas = logs.filter((item) => isFailedLogStatus(item.status)).length;
  const total = entregues + falhas;
  return { delivered: entregues, failed: falhas, total, pct: total === 0 ? null : (entregues / total) * 100 };
}
