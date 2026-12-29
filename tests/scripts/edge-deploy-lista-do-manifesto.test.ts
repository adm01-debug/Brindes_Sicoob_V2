/**
 * EDG-30: a lista publicada pelo workflow tem de sair do manifesto, não de uma
 * cópia mantida à mão.
 *
 * `requiredFunctions` é a fonte única: é o que o `check-edge-allowlist-coverage`
 * compara com as edges invocadas pelo produto, o que o `check-edge-authorization`
 * usa para saber o que está no ar, e o que o `verify-supabase-functions-published`
 * cobra `ACTIVE` depois do deploy. O laço do `deploy-sicoob-functions.yml` repetia
 * a lista digitada; bastava alguém acrescentar uma função em um lugar só para a
 * publicação parar em silêncio — que é exatamente o sintoma da EDG-30.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { requiredFunctions } from '../../scripts/ci/verify-supabase-functions-published.mjs';

// `import.meta.url` é reescrito pelo Vite nestes testes; a raiz é o cwd do vitest.
const WORKFLOW = resolve(process.cwd(), '.github/workflows/deploy-sicoob-functions.yml');

/** Nomes do `for function_name in … do` do workflow. */
export function lerListaDoWorkflow(conteudo: string): string[] {
  const inicio = conteudo.indexOf('for function_name in');
  if (inicio === -1) throw new Error('laço `for function_name in` não encontrado no workflow');
  const fim = conteudo.indexOf('          do', inicio);
  if (fim === -1) throw new Error('`do` do laço de publicação não encontrado');
  return conteudo
    .slice(inicio, fim)
    .replace(/\\\r?\n/g, ' ')
    .split(/\s+/)
    .filter((t) => /^[a-z][a-z0-9-]+$/.test(t))
    .filter((t) => t !== 'for' && t !== 'function_name' && t !== 'in');
}

describe('publicação de funções — paridade com a fonte única', () => {
  const workflow = readFileSync(WORKFLOW, 'utf8');

  it('publica exatamente as requiredFunctions, sem sobra nem falta', () => {
    const publicadas = lerListaDoWorkflow(workflow);
    const faltando = requiredFunctions.filter((fn) => !publicadas.includes(fn));
    const sobrando = publicadas.filter((fn) => !requiredFunctions.includes(fn));
    expect({ faltando, sobrando }).toEqual({ faltando: [], sobrando: [] });
  });

  it('não repete função no laço', () => {
    const publicadas = lerListaDoWorkflow(workflow);
    const repetidas = publicadas.filter((fn, i) => publicadas.indexOf(fn) !== i);
    expect(repetidas).toEqual([]);
  });

  it('o verificador pós-deploy lê a mesma lista', () => {
    expect(workflow).toContain('scripts/ci/verify-supabase-functions-published.mjs');
  });
});