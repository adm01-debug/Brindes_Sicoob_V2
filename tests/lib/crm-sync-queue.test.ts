import { describe, expect, it } from 'vitest';
import {
  MAX_CRM_SYNC_ATTEMPTS,
  clearCrmSyncQueue,
  crmSyncRetryDelay,
  dequeueCrmSync,
  dueCrmSyncEntries,
  enqueueCrmSyncFailure,
  isCrmSyncDue,
  readCrmSyncQueue,
  type CrmSyncQueueStorage,
} from '@/lib/crmSyncQueue';

function memoryStore(): CrmSyncQueueStorage & { raw: () => string | null } {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
    raw: () => map.values().next().value ?? null,
  };
}

const T0 = 1_700_000_000_000;

describe('fila local de reenvio do sync-quote-bitrix', () => {
  it('enfileira a falha sem duplicar o mesmo orçamento', () => {
    const store = memoryStore();
    enqueueCrmSyncFailure('q1', T0, store);
    const entries = enqueueCrmSyncFailure('q1', T0 + 1000, store);

    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ quoteId: 'q1', attempts: 2, lastAttemptAt: T0 + 1000 });
  });

  it('mantém orçamentos distintos em paralelo', () => {
    const store = memoryStore();
    enqueueCrmSyncFailure('q1', T0, store);
    enqueueCrmSyncFailure('q2', T0, store);

    expect(readCrmSyncQueue(store).map((entry) => entry.quoteId)).toEqual(['q1', 'q2']);
  });

  it('respeita o backoff: não vence antes do atraso da tentativa', () => {
    const store = memoryStore();
    const [entry] = enqueueCrmSyncFailure('q1', T0, store);
    const delay = crmSyncRetryDelay(entry);

    expect(delay).toBeGreaterThan(0);
    expect(isCrmSyncDue(entry, T0 + delay - 1)).toBe(false);
    expect(isCrmSyncDue(entry, T0 + delay)).toBe(true);
    expect(dueCrmSyncEntries(T0 + delay, store)).toHaveLength(1);
    expect(dueCrmSyncEntries(T0, store)).toHaveLength(0);
  });

  it('cresce o atraso a cada nova falha', () => {
    const store = memoryStore();
    const [primeira] = enqueueCrmSyncFailure('q1', T0, store);
    const [segunda] = enqueueCrmSyncFailure('q1', T0, store);

    expect(crmSyncRetryDelay(segunda)).toBeGreaterThan(crmSyncRetryDelay(primeira));
  });

  it('sai da fila depois do teto de tentativas e no sucesso', () => {
    const store = memoryStore();
    for (let i = 0; i < MAX_CRM_SYNC_ATTEMPTS; i += 1) enqueueCrmSyncFailure('q1', T0, store);
    expect(readCrmSyncQueue(store)[0]?.attempts).toBe(MAX_CRM_SYNC_ATTEMPTS);

    // A tentativa que estouraria o teto remove a entrada e não a recria: se
    // recriasse, o contador voltaria a 1 e o reenvio nunca terminaria.
    for (let i = 0; i < 2; i += 1) enqueueCrmSyncFailure('q1', T0, store);
    expect(readCrmSyncQueue(store)).toHaveLength(0);

    enqueueCrmSyncFailure('q2', T0, store);
    expect(dequeueCrmSync('q2', store)).toHaveLength(0);
  });

  it('descarta entrada corrompida em vez de travar a sincronização', () => {
    const store = memoryStore();
    store.setItem('sicoob:quote-crm-sync-queue', '{nao-e-json');

    expect(readCrmSyncQueue(store)).toEqual([]);
  });

  it('ignora itens que não são entradas válidas', () => {
    const store = memoryStore();
    store.setItem(
      'sicoob:quote-crm-sync-queue',
      JSON.stringify([{ quoteId: 'q1', attempts: 1, lastAttemptAt: T0 }, { quoteId: '' }, null]),
    );

    expect(readCrmSyncQueue(store)).toHaveLength(1);
  });

  it('limpa a fila no logout', () => {
    const store = memoryStore();
    enqueueCrmSyncFailure('q1', T0, store);
    clearCrmSyncQueue(store);

    expect(readCrmSyncQueue(store)).toEqual([]);
    expect(store.raw()).toBeNull();
  });
});
