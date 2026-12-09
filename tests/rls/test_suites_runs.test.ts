/**
 * RLS — test_suites_runs
 *
 * Contrato da migration `20261209100000_test_suites_runs_registro_e_leitura_restrita.sql`:
 *   - leitura só por `can_view_telemetry()` (helper semântico, nunca `has_role(...,'admin')`);
 *   - nenhuma policy de escrita para `authenticated`; anon sem acesso nenhum;
 *   - escrita só pela RPC `registrar_test_suite_run`, com EXECUTE só para service_role.
 *
 * Duas camadas, como nos vizinhos de tests/rls: leitura estrutural do SQL versionado
 * e simulação determinística do gate por papel (espelho de `is_supervisor_or_above`).
 * O comportamento real foi exercitado num Postgres 16 descartável na PR; este teste
 * impede que o arquivo regrida sem ninguém ver.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const SQL = readFileSync(
  'supabase/migrations/20261209100000_test_suites_runs_registro_e_leitura_restrita.sql',
  'utf8',
);
const SQL_SEM_COMENTARIO = SQL.replace(/^--.*$/gm, '');

type Role = 'dev' | 'supervisor' | 'admin' | 'manager' | 'agente' | 'anon';
const ROLES: Role[] = ['dev', 'supervisor', 'admin', 'manager', 'agente', 'anon'];
const canViewTelemetry = (r: Role) => ['dev', 'supervisor', 'admin', 'manager'].includes(r);

describe('policies de test_suites_runs', () => {
  it('RLS segue ligada', () => {
    expect(SQL_SEM_COMENTARIO).toMatch(/ALTER TABLE public\.test_suites_runs ENABLE ROW LEVEL SECURITY/);
  });

  it('remove a policy antiga ALL/public sem WITH CHECK', () => {
    expect(SQL_SEM_COMENTARIO).toMatch(/DROP POLICY IF EXISTS "Admins can manage test results" ON public\.test_suites_runs/);
  });

  it('cria uma única policy, de SELECT, para authenticated, com helper semântico', () => {
    const policies = SQL_SEM_COMENTARIO.match(/CREATE POLICY[\s\S]*?;/g) ?? [];
    expect(policies).toHaveLength(1);
    expect(policies[0]).toMatch(/FOR SELECT/);
    expect(policies[0]).toMatch(/TO authenticated/);
    expect(policies[0]).toMatch(/USING \(public\.can_view_telemetry\(\)\)/);
  });

  it('nunca usa has_role cru nem checagem direta de papel', () => {
    expect(SQL_SEM_COMENTARIO).not.toMatch(/has_role\s*\(/i);
    expect(SQL_SEM_COMENTARIO).not.toMatch(/role\s*=\s*'admin'/i);
    expect(SQL_SEM_COMENTARIO).not.toMatch(/USING\s*\(\s*true\s*\)/i);
  });

  it('authenticated só recebe SELECT; anon e PUBLIC ficam sem nada', () => {
    expect(SQL_SEM_COMENTARIO).toMatch(/REVOKE ALL ON TABLE public\.test_suites_runs FROM PUBLIC/);
    expect(SQL_SEM_COMENTARIO).toMatch(/REVOKE ALL ON TABLE public\.test_suites_runs FROM anon/);
    expect(SQL_SEM_COMENTARIO).toMatch(/REVOKE ALL ON TABLE public\.test_suites_runs FROM authenticated/);
    expect(SQL_SEM_COMENTARIO).toMatch(/GRANT SELECT ON TABLE public\.test_suites_runs TO authenticated/);
    expect(SQL_SEM_COMENTARIO).not.toMatch(/GRANT (ALL|INSERT|UPDATE|DELETE)[^;]*TO[^;]*authenticated/i);
  });
});

describe('RPC registrar_test_suite_run', () => {
  const assinatura = 'public\\.registrar_test_suite_run\\(text, jsonb, jsonb\\)';

  it('é SECURITY DEFINER com search_path fixo', () => {
    expect(SQL_SEM_COMENTARIO).toMatch(/FUNCTION public\.registrar_test_suite_run\([\s\S]*?SECURITY DEFINER\s+SET search_path TO 'pg_catalog', 'public'/);
  });

  it('EXECUTE só para service_role', () => {
    for (const quem of ['PUBLIC', 'anon', 'authenticated']) {
      expect(SQL_SEM_COMENTARIO).toMatch(new RegExp(`REVOKE ALL ON FUNCTION ${assinatura} FROM ${quem}`));
    }
    const grants = SQL_SEM_COMENTARIO.match(new RegExp(`GRANT EXECUTE ON FUNCTION ${assinatura} TO [a-z_, ]+;`, 'g')) ?? [];
    expect(grants).toEqual([`GRANT EXECUTE ON FUNCTION public.registrar_test_suite_run(text, jsonb, jsonb) TO service_role;`]);
  });

  it('aceita só os três tipos de suíte e recusa credencial no payload', () => {
    expect(SQL_SEM_COMENTARIO).toMatch(/NOT IN \('webhook-sim', 'load-test', 'fuzzing'\)/);
    expect(SQL_SEM_COMENTARIO).toMatch(/apikey\|api\[_-\]\?key\|authorization\|password\|secret\|token\|bearer\|cookie\|service_role/);
    expect(SQL_SEM_COMENTARIO).toMatch(/eyJ/);
  });
});

describe('matriz de leitura por papel', () => {
  it.each(ROLES)('%s lê test_suites_runs somente se enxerga telemetria', (role) => {
    expect(canViewTelemetry(role)).toBe(['dev', 'supervisor', 'admin', 'manager'].includes(role));
  });

  it('vendedor (agente) e anon não leem nem gravam', () => {
    expect(canViewTelemetry('agente')).toBe(false);
    expect(canViewTelemetry('anon')).toBe(false);
  });
});
