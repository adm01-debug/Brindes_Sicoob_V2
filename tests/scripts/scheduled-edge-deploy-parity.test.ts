import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const migrationDir = join(root, 'supabase/migrations');
const workflowPath = join(root, '.github/workflows/deploy-sicoob-functions.yml');
const verifyScriptPath = join(root, 'scripts/ci/verify-supabase-functions-published.mjs');

/**
 * Funções que já tiveram cron no histórico das migrations mas foram retiradas
 * de propósito — a migration que as aposenta desagenda o job e apaga o
 * dispatcher (PLC-42, 20261221120000_plc42_crm_nativo_substitui_bitrix24.sql).
 * Sem esta lista o teste exigiria publicar de novo uma edge apagada.
 */
const RETIRADAS_COM_O_CRON = new Set(['bitrix-sync', 'retry-quote-bitrix-sync']);

function cronManagedEdgeFunctions(): Set<string> {
  const functions = new Set<string>();
  for (const file of readdirSync(migrationDir)) {
    if (!file.endsWith('.sql')) continue;
    const source = readFileSync(join(migrationDir, file), 'utf8');
    if (!source.includes('dispatch_sicoob_')) continue;
    for (const match of source.matchAll(/\/functions\/v1\/([a-z0-9-]+)/gi)) {
      functions.add(match[1]);
    }
  }
  return functions;
}

function deploymentList(workflow: string): Set<string> {
  const block = workflow.match(/for function_name in \\\n([\s\S]*?)\n\s*do/)?.[1] ?? '';
  return new Set(
    block.split('\n')
      .map((line) => line.trim().replace(/\\$/, '').trim())
      .filter((entry) => /^[a-z][a-z0-9-]*$/.test(entry)),
  );
}

/** A confirmação pós-deploy é feita por `requiredFunctions` no script de verificação. */
function confirmationList(script: string): Set<string> {
  const block = script.match(/export const requiredFunctions = \[([\s\S]*?)\n\];/)?.[1] ?? '';
  return new Set([...block.matchAll(/'([a-z0-9-]+)'/g)].map(([, name]) => name));
}

describe('paridade entre os workers cron Sicoob e o workflow de publicação', () => {
  it('inclui cada Edge Function chamada por workers cron nas listas de deploy e confirmação', () => {
    const workflow = readFileSync(workflowPath, 'utf8');
    const cronFunctions = cronManagedEdgeFunctions();
    const deploy = deploymentList(workflow);
    const confirmed = confirmationList(readFileSync(verifyScriptPath, 'utf8'));

    expect(cronFunctions.size).toBeGreaterThan(0);
    expect(deploy.size).toBeGreaterThan(0);
    expect(confirmed.size).toBeGreaterThan(0);
    for (const functionName of cronFunctions) {
      if (RETIRADAS_COM_O_CRON.has(functionName)) continue;
      expect(existsSync(join(root, 'supabase/functions', functionName, 'index.ts'))).toBe(true);
      expect(deploy.has(functionName), `${functionName} ausente na lista de deploy`).toBe(true);
      expect(confirmed.has(functionName), `${functionName} ausente na confirmação`).toBe(true);
    }
  });
});
