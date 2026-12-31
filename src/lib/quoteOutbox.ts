/**
 * Caixa de saída de orçamentos criados sem conexão (QA-29).
 *
 * Quando `createQuote` falha por falta de rede, a criação não pode ser perdida:
 * o vendedor fez o orçamento inteiro. A entrada guarda o payload que a tela já
 * tinha em mãos e a **mesma chave de idempotência** do envio que falhou —
 * `QuoteService.create` é idempotente por essa chave, então reenviar nunca cria
 * orçamento duplicado, nem quando o servidor gravou e a resposta se perdeu.
 *
 * O que fica no navegador é o que o vendedor digitou, nada de credencial: o
 * reenvio usa a sessão do usuário no momento em que roda.
 *
 * Retenção: depois de `MAX_QUOTE_OUTBOX_ATTEMPTS` falhas a entrada fica marcada
 * como `falhou` e continua visível, em vez de sumir em silêncio.
 */
import type { Quote, QuoteItem } from '@/hooks/quotes/quoteTypes';

const STORAGE_KEY = 'sicoob:quote-outbox';
const MAX_QUOTE_OUTBOX_ATTEMPTS = 5;
const RETRY_DELAYS_MS: readonly number[] = [15_000, 60_000, 5 * 60_000, 15 * 60_000];

export interface QuoteOutboxEntry {
  /** Chave de idempotência do envio: reenviar com ela não duplica o orçamento. */
  idempotencyKey: string;
  quote: Partial<Quote>;
  items: QuoteItem[];
  userId: string;
  orgId: string | null;
  attempts: number;
  lastAttemptAt: number;
  /** Último erro observado, para a tela poder explicar o que aconteceu. */
  lastError: string | null;
  status: 'pendente' | 'falhou';
}

export interface QuoteOutboxStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function resolveStorage(): QuoteOutboxStorage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

const memoryStorage: QuoteOutboxStorage = (() => {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
})();

function isEntry(value: unknown): value is QuoteOutboxEntry {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<QuoteOutboxEntry>;
  return (
    typeof candidate.idempotencyKey === 'string' &&
    candidate.idempotencyKey.length > 0 &&
    typeof candidate.userId === 'string' &&
    candidate.userId.length > 0 &&
    Array.isArray(candidate.items) &&
    Boolean(candidate.quote) &&
    typeof candidate.attempts === 'number' &&
    typeof candidate.lastAttemptAt === 'number'
  );
}

export function readQuoteOutbox(storage: QuoteOutboxStorage | null = resolveStorage()): QuoteOutboxEntry[] {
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
    return Array.isArray(parsed) ? parsed.filter(isEntry) : [];
  } catch {
    // Entrada corrompida não pode travar a caixa de saída inteira.
    return [];
  }
}

function writeQuoteOutbox(entries: readonly QuoteOutboxEntry[], storage: QuoteOutboxStorage | null): void {
  const target = storage ?? memoryStorage;
  try {
    if (entries.length === 0) target.removeItem(STORAGE_KEY);
    else target.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Cota cheia: mantém ao menos a fila em memória desta sessão.
    target.setItem(STORAGE_KEY, JSON.stringify(entries));
  }
}

/**
 * Rede de segurança do reenvio. Só conta como "sem conexão" o que claramente
 * é falha de rede; erro de negócio do servidor (validação, permissão) precisa
 * aparecer na tela em vez de virar fila silenciosa.
 */
export function isNetworkFailure(error: unknown): boolean {
  if (error === null || error === undefined) return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  if (error instanceof TypeError) return true;
  // Erros do Supabase chegam como objeto simples com `message`, não como Error.
  const detalhe =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && 'message' in error
        ? String((error as { message: unknown }).message ?? '')
        : String(error);
  const texto = detalhe.toLowerCase();
  return /failed to fetch|networkerror|network request failed|load failed|fetch failed|err_internet|offline|timed out|timeout/.test(texto);
}

export function enqueueQuoteOutbox(
  entrada: Omit<QuoteOutboxEntry, 'attempts' | 'lastAttemptAt' | 'lastError' | 'status'>,
  now: number = Date.now(),
  storage: QuoteOutboxStorage | null = resolveStorage(),
): QuoteOutboxEntry[] {
  if (!entrada.idempotencyKey) return readQuoteOutbox(storage);
  const entries = readQuoteOutbox(storage).filter((e) => e.idempotencyKey !== entrada.idempotencyKey);
  const next: QuoteOutboxEntry = {
    ...entrada,
    attempts: 0,
    lastAttemptAt: now,
    lastError: null,
    status: 'pendente',
  };
  const updated = [...entries, next];
  writeQuoteOutbox(updated, storage);
  return updated;
}

/** Marca a tentativa que falhou. Depois do teto a entrada para de ser retentada. */
export function registerQuoteOutboxFailure(
  idempotencyKey: string,
  error: unknown,
  now: number = Date.now(),
  storage: QuoteOutboxStorage | null = resolveStorage(),
): QuoteOutboxEntry[] {
  const mensagem = error instanceof Error ? error.message : String(error ?? '');
  const updated = readQuoteOutbox(storage).map((entry) => {
    if (entry.idempotencyKey !== idempotencyKey) return entry;
    const attempts = entry.attempts + 1;
    return {
      ...entry,
      attempts,
      lastAttemptAt: now,
      lastError: mensagem || null,
      status: attempts >= MAX_QUOTE_OUTBOX_ATTEMPTS ? 'falhou' : 'pendente',
    } as QuoteOutboxEntry;
  });
  writeQuoteOutbox(updated, storage);
  return updated;
}

export function removeFromQuoteOutbox(
  idempotencyKey: string,
  storage: QuoteOutboxStorage | null = resolveStorage(),
): QuoteOutboxEntry[] {
  const updated = readQuoteOutbox(storage).filter((e) => e.idempotencyKey !== idempotencyKey);
  writeQuoteOutbox(updated, storage);
  return updated;
}

export function quoteOutboxRetryDelay(entry: QuoteOutboxEntry): number {
  const index = Math.min(Math.max(entry.attempts - 1, 0), RETRY_DELAYS_MS.length - 1);
  return RETRY_DELAYS_MS[index] ?? 0;
}

export function isQuoteOutboxDue(entry: QuoteOutboxEntry, now: number = Date.now()): boolean {
  if (entry.status === 'falhou') return false;
  return now - entry.lastAttemptAt >= quoteOutboxRetryDelay(entry);
}

/** Entradas que podem ser reenviadas agora, só do usuário da sessão atual. */
export function dueQuoteOutboxEntries(
  userId: string,
  now: number = Date.now(),
  storage: QuoteOutboxStorage | null = resolveStorage(),
): QuoteOutboxEntry[] {
  return readQuoteOutbox(storage).filter(
    (entry) => entry.userId === userId && isQuoteOutboxDue(entry, now),
  );
}

/** Usado no logout: orçamento de um usuário não pode ser enviado como outro. */
export function clearQuoteOutbox(storage: QuoteOutboxStorage | null = resolveStorage()): void {
  writeQuoteOutbox([], storage);
}

export { MAX_QUOTE_OUTBOX_ATTEMPTS };
