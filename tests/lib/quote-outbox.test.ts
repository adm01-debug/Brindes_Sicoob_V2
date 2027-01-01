import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));

import {
  MAX_QUOTE_OUTBOX_ATTEMPTS,
  clearQuoteOutbox,
  dueQuoteOutboxEntries,
  enqueueQuoteOutbox,
  isNetworkFailure,
  isQuoteOutboxDue,
  quoteOutboxRetryDelay,
  readQuoteOutbox,
  registerQuoteOutboxFailure,
  removeFromQuoteOutbox,
} from '@/lib/quoteOutbox';

const usuario = 'user-1';

function entrada(chave: string) {
  return {
    idempotencyKey: chave,
    quote: { id: `${chave}-quote` } as never,
    items: [] as never[],
    userId: usuario,
    orgId: null,
  };
}

beforeEach(() => {
  window.localStorage.clear();
  clearQuoteOutbox();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('enqueueQuoteOutbox', () => {
  it('guarda uma entrada por chave de idempotencia', () => {
    enqueueQuoteOutbox(entrada('k1'));
    enqueueQuoteOutbox(entrada('k2'));
    enqueueQuoteOutbox(entrada('k2'));

    const fila = readQuoteOutbox();
    expect(fila).toHaveLength(2);
    expect(fila.map((e) => e.idempotencyKey)).toEqual(['k1', 'k2']);
    expect(fila.every((e) => e.status === 'pendente')).toBe(true);
    expect(fila.every((e) => e.attempts === 0)).toBe(true);
  });
});

describe('isNetworkFailure', () => {
  it('trata falha de transporte como queda de rede', () => {
    expect(isNetworkFailure(new TypeError('Failed to fetch'))).toBe(true);
    expect(isNetworkFailure({ message: 'NetworkError when attempting to fetch resource' })).toBe(true);
    expect(isNetworkFailure({ message: 'fetch failed' })).toBe(true);
    expect(isNetworkFailure({ message: 'The operation timed out' })).toBe(true);
  });

  it('nao confunde erro de negocio com queda de rede', () => {
    expect(isNetworkFailure({ message: 'duplicate key value violates unique constraint' })).toBe(false);
    expect(isNetworkFailure({ message: 'permission denied for table quotes' })).toBe(false);
    expect(isNetworkFailure(new Error('valor minima nao atingido'))).toBe(false);
  });

  it('reconhece o navegador sem conexao', () => {
    const original = Object.getOwnPropertyDescriptor(window.navigator, 'onLine');
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => false });
    try {
      expect(isNetworkFailure(new Error('qualquer coisa'))).toBe(true);
    } finally {
      if (original) Object.defineProperty(window.navigator, 'onLine', original);
    }
  });

  it('nao quebra com valores vazios', () => {
    expect(isNetworkFailure(null)).toBe(false);
    expect(isNetworkFailure(undefined)).toBe(false);
  });
});

describe('backoff da fila', () => {
  it('cresce a espera a cada tentativa', () => {
    const espera = (attempts: number) => quoteOutboxRetryDelay({ attempts } as never);
    expect(espera(1)).toBeLessThan(espera(2));
    expect(espera(2)).toBeLessThan(espera(3));
    expect(espera(99)).toBe(espera(MAX_QUOTE_OUTBOX_ATTEMPTS));
  });

  it('so considera vencida depois do intervalo', () => {
    const agora = Date.parse('2026-12-24T12:00:00Z');
    enqueueQuoteOutbox(entrada('k1'), agora);

    const espera = quoteOutboxRetryDelay(readQuoteOutbox()[0]);
    expect(dueQuoteOutboxEntries(usuario, agora)).toHaveLength(0);
    expect(dueQuoteOutboxEntries(usuario, agora + espera + 1000)).toHaveLength(1);
    expect(dueQuoteOutboxEntries('outro-usuario', agora + espera + 1000)).toHaveLength(0);
  });
});

describe('registerQuoteOutboxFailure', () => {
  it('marca falhou ao atingir o teto de tentativas', () => {
    const agora = Date.parse('2026-12-24T12:00:00Z');
    enqueueQuoteOutbox(entrada('k1'), agora);

    for (let i = 0; i < MAX_QUOTE_OUTBOX_ATTEMPTS; i += 1) {
      registerQuoteOutboxFailure('k1', new Error('sem conexao'), agora);
    }

    const [entradaFalha] = readQuoteOutbox();
    expect(entradaFalha.attempts).toBe(MAX_QUOTE_OUTBOX_ATTEMPTS);
    expect(entradaFalha.status).toBe('falhou');
    expect(entradaFalha.lastError).toContain('sem conexao');
    expect(isQuoteOutboxDue(entradaFalha, Date.parse('2026-12-25T12:00:00Z'))).toBe(false);
  });

  it('ignora chave inexistente', () => {
    expect(() => registerQuoteOutboxFailure('nao-existe', new Error('x'))).not.toThrow();
    expect(readQuoteOutbox()).toHaveLength(0);
  });
});

describe('removeFromQuoteOutbox', () => {
  it('remove so a chave confirmada', () => {
    enqueueQuoteOutbox(entrada('k1'));
    enqueueQuoteOutbox(entrada('k2'));

    removeFromQuoteOutbox('k1');
    expect(readQuoteOutbox().map((e) => e.idempotencyKey)).toEqual(['k2']);
  });
});
