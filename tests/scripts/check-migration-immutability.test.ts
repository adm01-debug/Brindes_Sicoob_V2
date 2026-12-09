import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SCRIPT = resolve(__dirname, '../../scripts/check-migration-immutability.mjs');

/**
 * Sob o hook pre-push de um git worktree vinculado, o processo do hook herda
 * GIT_DIR/GIT_WORK_TREE apontando para o repositório real. Sem remover essas
 * variáveis, os comandos git abaixo (apesar do `cwd` explícito para o tmpdir
 * isolado) operam no repositório real em vez do fixture — já corrompeu o
 * índice/config de múltiplos worktrees nesta sessão (ex.: `core.bare` virando
 * `true`). `cwd` por si só não tem precedência sobre essas variáveis de ambiente.
 */
const GIT_ENV_KEYS_TO_STRIP = [
  'GIT_DIR',
  'GIT_WORK_TREE',
  'GIT_INDEX_FILE',
  'GIT_COMMON_DIR',
  'GIT_OBJECT_DIRECTORY',
  'GIT_ALTERNATE_OBJECT_DIRECTORIES',
  'GIT_CEILING_DIRECTORIES',
];
function isolatedEnv(extra: Record<string, string> = {}) {
  const env = { ...process.env, ...extra };
  for (const key of GIT_ENV_KEYS_TO_STRIP) delete env[key];
  return env;
}

const git = (cwd: string, ...args: string[]) => {
  const result = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd, encoding: 'utf8', env: isolatedEnv() });
  if (result.status !== 0) throw new Error(`git ${args.join(' ')}: ${result.stderr}`);
  return result.stdout.trim();
};

/** Repo com `main` (2 migrations) e um branch de trabalho; origin/main aponta para a main. */
function repo() {
  const dir = mkdtempSync(join(tmpdir(), 'mig-immut-'));
  git(dir, 'init', '-q', '-b', 'main');
  mkdirSync(join(dir, 'supabase/migrations'), { recursive: true });
  writeFileSync(join(dir, 'supabase/migrations/20260101000000_a.sql'), 'select 1;\n');
  writeFileSync(join(dir, 'supabase/migrations/20260102000000_b.sql'), 'select 2;\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'base');
  git(dir, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
  git(dir, 'checkout', '-q', '-b', 'trabalho');
  return dir;
}
const run = (cwd: string, env: Record<string, string> = {}) =>
  spawnSync(process.execPath, [SCRIPT], { cwd, encoding: 'utf8', env: isolatedEnv({ MIGRATION_BASE_REF: '', GITHUB_BASE_REF: '', GITHUB_EVENT_BEFORE: '', ...env }) });
const commit = (dir: string, message = 'mudanca') => {
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', message);
};

describe('check-migration-immutability', () => {
  it('migration nova passa', () => {
    const dir = repo();
    writeFileSync(join(dir, 'supabase/migrations/20260103000000_c.sql'), 'select 3;\n');
    commit(dir);
    expect(run(dir).status).toBe(0);
  });

  it('editar migration existente reprova', () => {
    const dir = repo();
    writeFileSync(join(dir, 'supabase/migrations/20260101000000_a.sql'), 'drop table x;\n');
    commit(dir);
    const result = run(dir);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('modificado');
  });

  it('remover migration existente reprova', () => {
    const dir = repo();
    rmSync(join(dir, 'supabase/migrations/20260101000000_a.sql'));
    commit(dir);
    expect(run(dir).status).toBe(1);
  });

  it('trocar migration por symlink (mudança de tipo) reprova', () => {
    const dir = repo();
    rmSync(join(dir, 'supabase/migrations/20260101000000_a.sql'));
    symlinkSync('20260102000000_b.sql', join(dir, 'supabase/migrations/20260101000000_a.sql'));
    commit(dir);
    const result = run(dir);
    expect(result.status, result.stdout).toBe(1);
    expect(result.stderr).toContain('tipo alterado');
  });

  it('branch atrasado em relação à main não acusa migration nova da main como "removida"', () => {
    const dir = repo();
    // a main avança com uma migration nova; o branch de trabalho não a tem
    git(dir, 'checkout', '-q', 'main');
    writeFileSync(join(dir, 'supabase/migrations/20260104000000_d.sql'), 'select 4;\n');
    commit(dir, 'main avancou');
    git(dir, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
    git(dir, 'checkout', '-q', 'trabalho');
    writeFileSync(join(dir, 'README.md'), 'x\n');
    commit(dir, 'trabalho');
    const result = run(dir);
    expect(result.status, result.stderr).toBe(0);
  });

  it('arquivar migration intacta em supabase/migrations_archive/ passa', () => {
    const dir = repo();
    mkdirSync(join(dir, 'supabase/migrations_archive/2026-12'), { recursive: true });
    git(dir, 'mv', 'supabase/migrations/20260101000000_a.sql', 'supabase/migrations_archive/2026-12/20260101000000_a.sql');
    commit(dir);
    const result = run(dir);
    expect(result.status, result.stderr).toBe(0);
  });

  it('mover migration para supabase/migrations_archive/ COM edição reprova', () => {
    const dir = repo();
    mkdirSync(join(dir, 'supabase/migrations_archive/2026-12'), { recursive: true });
    git(dir, 'mv', 'supabase/migrations/20260101000000_a.sql', 'supabase/migrations_archive/2026-12/20260101000000_a.sql');
    // Acrescenta (não substitui) para preservar similaridade suficiente e o git
    // continuar pareando como rename (R<100) em vez de D+A desconectados — o
    // conteúdo original somado à edição é o que prova que não é um rename limpo.
    const path = join(dir, 'supabase/migrations_archive/2026-12/20260101000000_a.sql');
    writeFileSync(path, 'select 1;\ndrop table x;\n');
    commit(dir);
    const result = run(dir);
    // Pareado como rename<100% (reprovado por não ser 100%) ou, se o git não
    // parear, aparece como D+A desconectados — a linha D também reprova.
    expect(result.status, result.stderr).toBe(1);
  });

  it('mover migration para fora de supabase/migrations_archive/ reprova', () => {
    const dir = repo();
    mkdirSync(join(dir, 'outro-lugar'), { recursive: true });
    git(dir, 'mv', 'supabase/migrations/20260101000000_a.sql', 'outro-lugar/20260101000000_a.sql');
    commit(dir);
    const result = run(dir);
    expect(result.status, result.stderr).toBe(1);
    expect(result.stderr).toContain('renomeado');
  });

  it('GITHUB_EVENT_BEFORE zerado (SHA sem objeto) cai no próximo candidato em vez de quebrar', () => {
    const dir = repo();
    writeFileSync(join(dir, 'supabase/migrations/20260101000000_a.sql'), 'drop table x;\n');
    commit(dir);
    const result = run(dir, { GITHUB_EVENT_BEFORE: '0'.repeat(40) });
    expect(result.stderr).not.toContain('bad object');
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('modificado');
  });
});
