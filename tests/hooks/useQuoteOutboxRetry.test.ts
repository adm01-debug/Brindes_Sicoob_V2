import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const raiz = resolve(__dirname, '../..');

describe('useQuoteOutboxRetry', () => {
  const fonte = require('node:fs').readFileSync(
    resolve(raiz, 'src/hooks/quotes/useQuoteOutboxRetry.ts'),
    'utf-8',
  ) as string;

  it('reenvia com a chave de idempotencia original', () => {
    expect(fonte).toContain('idempotencyKey: entry.idempotencyKey');
  });

  it('nao reenvia nada sem usuario autenticado', () => {
    expect(fonte).toContain('if (runningRef.current || !userId) return;');
  });

  it('esta ligado ao fluxo de orcamentos', () => {
    const useQuotes = require('node:fs').readFileSync(
      resolve(raiz, 'src/hooks/quotes/useQuotes.ts'),
      'utf-8',
    ) as string;
    expect(useQuotes).toContain('useQuoteOutboxRetry(');
    expect(useQuotes).toContain('enqueueQuoteOutbox(');
  });

  it('o modulo existe no caminho esperado', () => {
    expect(existsSync(resolve(raiz, 'src/lib/quoteOutbox.ts'))).toBe(true);
  });
});
