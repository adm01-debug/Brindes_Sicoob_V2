/**
 * Fila local de reenvio do `sync-quote-bitrix` (VAR-158).
 *
 * O servidor já é idempotente (o n8n cria ou atualiza pelo código do orçamento),
 * então reenviar é seguro. Antes desta fila, uma falha do CRM só gerava um toast
 * "Não foi possível sincronizar com o CRM" e o orçamento ficava sem vínculo —
 * sem nenhuma nova tentativa.
 *
 * A fila guarda apenas o id do orçamento e o instante da última tentativa.
 * Nada de payload, credencial ou dado do cliente: o servidor resolve o resto.
 */

const STORAGE_KEY = 'sicoob:quote-crm-sync-queue';

/** Backoff por número de tentativas já feitas (índice = tentativas). */
const RETRY_DELAYS_MS: readonly number[] = [30_000, 2 * 60_000, 10 * 60_000, 30 * 60_000, 60 * 60_000];

/** Depois deste número de falhas a entrada sai da fila e vira pendência manual. */
export const MAX_CRM_SYNC_ATTEMPTS = RETRY_DELAYS_MS.length;

export interface CrmSyncQueueEntry {
  quoteId: string;
  attempts: number;
  /** Epoch ms da última falha registrada. */
  lastAttemptAt: number;
}

export interface CrmSyncQueueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function resolveStorage(): CrmSyncQueueStorage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    // Modo privativo/iframe sem cookie: a fila passa a ser só de memória.
    return null;
  }
}

const memoryStorage: CrmSyncQueueStorage = (() => {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
})();

function isEntry(value: unknown): value is CrmSyncQueueEntry {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<CrmSyncQueueEntry>;
  return (
    typeof candidate.quoteId === 'string' &&
    candidate.quoteId.length > 0 &&
    typeof candidate.attempts === 'number' &&
    Number.isFinite(candidate.attempts) &&
    typeof candidate.lastAttemptAt === 'number' &&
    Number.isFinite(candidate.lastAttemptAt)
  );
}

export function readCrmSyncQueue(storage: CrmSyncQueueStorage | null = resolveStorage()): CrmSyncQueueEntry[] {
  const target = storage ?? memoryStorage;
  let raw: string | null = null;
  try {
    raw = target.getItem(STORAGE_KEY);
  } catch {
    return [];
  }
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isEntry);
  } catch {
    // Entrada corrompida: descarta em vez de travar a sincronização inteira.
    return [];
  }
}

function writeCrmSyncQueue(entries: readonly CrmSyncQueueEntry[], storage: CrmSyncQueueStorage | null): void {
  const target = storage ?? memoryStorage;
  try {
    if (entries.length === 0) target.removeItem(STORAGE_KEY);
    else target.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Cota cheia: mantém a fila em memória desta sessão.
    target.setItem(STORAGE_KEY, JSON.stringify(entries));
  }
}

/** Registra (ou incrementa) a tentativa de um orçamento. Uma entrada por id. */
export function enqueueCrmSyncFailure(
  quoteId: string,
  now: number = Date.now(),
  storage: CrmSyncQueueStorage | null = resolveStorage(),
): CrmSyncQueueEntry[] {
  if (!quoteId) return readCrmSyncQueue(storage);
  const entries = readCrmSyncQueue(storage);
  const current = entries.find((entry) => entry.quoteId === quoteId);
  const attempts = (current?.attempts ?? 0) + 1;
  // Entrada que já estourou o teto sai da fila e não é recriada aqui: senão o
  // contador voltaria a 1 a cada falha e o reenvio nunca terminaria.
  if (attempts > MAX_CRM_SYNC_ATTEMPTS) {
    const cleaned = entries.filter((entry) => entry.quoteId !== quoteId);
    writeCrmSyncQueue(cleaned, storage);
    return cleaned;
  }
  const next: CrmSyncQueueEntry = { quoteId, attempts, lastAttemptAt: now };
  const updated = [...entries.filter((entry) => entry.quoteId !== quoteId), next];
  writeCrmSyncQueue(updated, storage);
  return updated;
}

export function dequeueCrmSync(quoteId: string, storage: CrmSyncQueueStorage | null = resolveStorage()): CrmSyncQueueEntry[] {
  const updated = readCrmSyncQueue(storage).filter((entry) => entry.quoteId !== quoteId);
  writeCrmSyncQueue(updated, storage);
  return updated;
}

/** Espera em ms antes da próxima tentativa; `0` = pode tentar agora. */
export function crmSyncRetryDelay(entry: CrmSyncQueueEntry): number {
  const index = Math.min(Math.max(entry.attempts - 1, 0), RETRY_DELAYS_MS.length - 1);
  const delay = RETRY_DELAYS_MS[index];
  return delay ?? RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1] ?? 0;
}

export function isCrmSyncDue(entry: CrmSyncQueueEntry, now: number = Date.now()): boolean {
  return now - entry.lastAttemptAt >= crmSyncRetryDelay(entry);
}

export function dueCrmSyncEntries(
  now: number = Date.now(),
  storage: CrmSyncQueueStorage | null = resolveStorage(),
): CrmSyncQueueEntry[] {
  return readCrmSyncQueue(storage).filter((entry) => isCrmSyncDue(entry, now));
}

/** Usado no logout: a fila de um usuário não pode ser reenviada por outro. */
export function clearCrmSyncQueue(storage: CrmSyncQueueStorage | null = resolveStorage()): void {
  writeCrmSyncQueue([], storage);
}
