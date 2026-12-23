#!/usr/bin/env node
/**
 * PLC-13 — Convenção de commits.
 *
 * O histórico do repo é lido por humano e por agente; sem prefixo não dá para
 * saber se um commit corrige, cria ou só ajusta infraestrutura. Este validador
 * é usado pelo hook `.husky/commit-msg` e pode ser chamado à mão:
 *
 *   node scripts/validate-commit-msg.mjs .git/COMMIT_EDITMSG
 */
import { readFileSync } from 'node:fs';

export const TIPOS = ['feat', 'fix', 'chore', 'docs', 'test', 'refactor', 'perf', 'infra', 'style', 'build', 'ci', 'revert'];

const REGRA = new RegExp(`^(${TIPOS.join('|')})(\\([a-z0-9._/-]+\\))?!?: .{8,}$`);

/** Commits do robô do GitHub e merges de release não precisam do prefixo. */
const ISENTOS = [
  /^Merge (branch|pull request|remote-tracking)/i,
  /^Revert "/,
  /^(chore|fix|feat)\(release\): /i,
];

export function validarCommit(mensagem, { isentos = ISENTOS } = {}) {
  const linhas = mensagem
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));
  if (linhas.length === 0) return { ok: false, motivo: 'mensagem de commit vazia' };
  const assunto = linhas[0];
  if (isentos.some((re) => re.test(assunto))) return { ok: true, isento: true };
  if (REGRA.test(assunto)) return { ok: true };
  return {
    ok: false,
    motivo:
      `assunto fora da convenção: "${assunto}"\n` +
      `use <tipo>(<escopo>): <assunto> com tipo em: ${TIPOS.join(', ')}`,
  };
}

const arquivo = process.argv[2];
if (arquivo) {
  const { ok, motivo } = validarCommit(readFileSync(arquivo, 'utf8'));
  if (!ok) {
    console.error(`\n❌ commit recusado — ${motivo}\n`);
    process.exit(1);
  }
}
