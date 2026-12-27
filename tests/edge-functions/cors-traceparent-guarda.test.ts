import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * `src/lib/request-id-injection.ts` põe `x-request-id` e `traceparent` em TODA
 * chamada da tela às edge functions. Lista de cabeçalhos sem eles faz o navegador
 * barrar a chamada no pré-voo, sem deixar log no servidor.
 */
const RAIZ = join(process.cwd(), 'supabase/functions');
// Só chamada por script de teste, nunca pela tela.
const FORA_DA_TELA = new Set(['e2e-cleanup/index.ts']);

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return arquivos(caminho);
    return caminho.endsWith('.ts') && !caminho.includes('.test.') ? [caminho] : [];
  });
}

describe('CORS das edge functions chamadas pela tela', () => {
  it('toda lista de cabeçalhos aceita x-request-id e traceparent', () => {
    const faltando = arquivos(RAIZ).flatMap((caminho) => {
      const relativo = caminho.slice(RAIZ.length + 1);
      if (FORA_DA_TELA.has(relativo)) return [];
      const listas = readFileSync(caminho, 'utf8').matchAll(
        /["']Access-Control-Allow-Headers["']\s*:\s*["']([^"']*)["']/g,
      );
      return [...listas]
        .filter(([, lista]) => !/x-request-id/i.test(lista) || !/traceparent/i.test(lista))
        .map(() => relativo);
    });
    expect(faltando).toEqual([]);
  });
});
