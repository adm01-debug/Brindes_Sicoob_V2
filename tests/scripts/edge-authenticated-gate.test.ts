/**
 * Gate 4c de `scripts/check-edge-authorization.mjs`: edge da categoria
 * `authenticated` precisa autenticar o chamador no handler. Até 28/11/2026 o
 * gate só olhava supervisor/dev, e kit-ai-builder, kit-identity-suggest e
 * quote-sync aceitavam chamada anônima. Os casos abaixo são as burlas que uma
 * busca por texto aceitaria (menção em string, resultado descartado) e que a
 * prova por AST tem de recusar.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const RAIZ = resolve(__dirname, '../..');
const ALVO = 'supabase/functions/kit-ai-builder/index.ts';
const AUTH = "  const auth = await authorize(req, { requireRole: 'agente', enforceServerSide: true });\n  if (!auth.ok) return auth.response;\n";

/** Cópia da árvore onde o handler pode ser estragado sem tocar no repo. */
function arvore(mudarHandler: (fonte: string) => string) {
  const dir = mkdtempSync(join(tmpdir(), 'edge-auth-gate-'));
  mkdirSync(join(dir, 'supabase'), { recursive: true });
  cpSync(join(RAIZ, 'scripts'), join(dir, 'scripts'), { recursive: true });
  cpSync(join(RAIZ, 'supabase/functions'), join(dir, 'supabase/functions'), { recursive: true });
  cpSync(join(RAIZ, 'supabase/config.toml'), join(dir, 'supabase/config.toml'));
  // O gate importa `typescript`; sem isto o Node procuraria node_modules a
  // partir de /tmp e o processo morreria antes de validar coisa alguma.
  symlinkSync(join(RAIZ, 'node_modules'), join(dir, 'node_modules'), 'dir');
  const fonte = readFileSync(join(RAIZ, ALVO), 'utf8');
  expect(fonte, 'trecho de autenticação esperado em kit-ai-builder').toContain(AUTH);
  writeFileSync(join(dir, ALVO), mudarHandler(fonte));
  return dir;
}
const rodar = (cwd: string) =>
  spawnSync(process.execPath, ['scripts/check-edge-authorization.mjs'], { cwd, encoding: 'utf8' });

describe('gate 4c — authenticated exige autenticação efetiva no handler', () => {
  it('árvore intacta passa', () => {
    const r = rodar(arvore((f) => f));
    expect(r.status, r.stdout + r.stderr).toBe(0);
  });

  it.each([
    ['sem autenticação', ''],
    ['menção em string', "  console.log('authorize( pendente');\n"],
    ['resultado do authorize descartado', '  await authorize(req);\n'],
    ['menção em template string', '  const msg = `use supabase.auth.getUser() aqui`;\n  console.log(msg);\n'],
  ])('%s reprova', (_caso, troca) => {
    const r = rodar(arvore((f) => f.replace(AUTH, troca)));
    expect(r.status, r.stdout).toBe(1);
    expect(r.stdout + r.stderr).toContain('[enforcement] kit-ai-builder (categoria=authenticated)');
  });
});
