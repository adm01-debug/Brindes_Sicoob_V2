import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const code = readFileSync(
  resolve(process.cwd(), 'supabase/functions/manage-users/index.ts'),
  'utf8',
);

/** Trecho do ramo da ação, do `if` dela até o `if` da ação seguinte. */
function ramo(action: string): string {
  const inicio = code.indexOf(`payload.action === '${action}'`);
  expect(inicio, `ramo da ação ${action} não encontrado`).toBeGreaterThan(-1);
  const depois = code.indexOf('payload.action ===', inicio + action.length);
  return code.slice(inicio, depois === -1 ? code.length : depois);
}

describe('autorização de manage-users', () => {
  it('resolve o papel de quem chama, porque is_supervisor_or_above não separa supervisor de dev', () => {
    expect(code).toContain("is_supervisor_or_above");
    expect(code).toMatch(/const\s+callerIsDev\s*=\s*normalizeRole\([\s\S]*?\)\s*===\s*'dev'/);
    expect(code).toMatch(/\.from\('user_roles'\)[\s\S]*?\.eq\('user_id',\s*caller\.id\)/);
  });

  it('normaliza admin e manager como supervisor e trata ausência de papel como vendedor', () => {
    expect(code).toMatch(
      /function normalizeRole\([\s\S]*?if \(!role\) return 'vendedor';[\s\S]*?'admin' \|\| role === 'manager' \? 'supervisor' : role/,
    );
  });

  it('create recusa conceder o papel dev quando quem chama não é dev', () => {
    const trecho = ramo('create');
    const guarda = trecho.indexOf("payload.role === 'dev' && !callerIsDev");
    const criacao = trecho.indexOf('auth.admin.createUser');
    expect(guarda).toBeGreaterThan(-1);
    expect(criacao).toBeGreaterThan(-1);
    // A guarda tem de vir antes da criação: 403 sem conta criada.
    expect(guarda).toBeLessThan(criacao);
    expect(trecho).toContain('DEV_ONLY_ERROR');
  });

  for (const [action, chamada] of [
    ['update_email', 'auth.admin.updateUserById'],
    ['update_password', 'auth.admin.updateUserById'],
    ['delete', 'auth.admin.deleteUser'],
  ] as const) {
    it(`${action} carrega o papel do alvo e recusa alvo dev antes de chamar o admin API`, () => {
      const trecho = ramo(action);
      const carga = trecho.indexOf('targetRoleOf(payload.user_id)');
      const guarda = trecho.indexOf("target.role === 'dev' && !callerIsDev");
      const admin = trecho.indexOf(chamada);
      expect(carga).toBeGreaterThan(-1);
      expect(guarda).toBeGreaterThan(-1);
      expect(admin).toBeGreaterThan(-1);
      expect(carga).toBeLessThan(guarda);
      expect(guarda).toBeLessThan(admin);
    });
  }

  it('toda ação aceita grava em admin_audit_log', () => {
    expect(code).toMatch(/\.from\('admin_audit_log'\)\s*\.insert\(/);
    for (const action of [
      'user.create',
      'user.update_email',
      'user.update_password',
      'user.delete',
    ]) {
      expect(code).toContain(`audit('${action}'`);
    }
    // promote_role continua com a auditoria própria dele.
    expect(code).toContain("source: 'manage-users.promote_role'");
  });

  it('a auditoria de troca de senha não carrega a senha', () => {
    const trecho = ramo('update_password');
    const auditoria = trecho.slice(trecho.indexOf("audit('user.update_password'"));
    expect(auditoria).not.toContain('new_password');
  });

  it('promote_role mantém step-up de senha, justificativa e bloqueio de alvo dev', () => {
    const trecho = ramo('promote_role');
    expect(trecho).toContain('signInWithPassword');
    expect(trecho).toContain('payload.reason');
    expect(trecho).toMatch(/normalizedPrev === 'dev'/);
  });
});
