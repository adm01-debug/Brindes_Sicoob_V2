import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const source = (name: string) => readFileSync(
  resolve(process.cwd(), `supabase/functions/${name}/index.ts`),
  'utf8',
);

describe('autorização das Edge Functions de seed Sicoob', () => {
  // `sicoob-seed-debug` saiu da lista em QA-40: virou 410 e publicada como
  // 410, então a autorização exigida dele passou a ser a cobertura de
  // `tests/edge-functions/desativacao-rotinas.test.ts`.
  for (const name of ['sicoob-seed', 'sicoob-seed-qa']) {
    it(`${name} exige papel dev pelo helper compartilhado`, () => {
      const code = source(name);
      expect(code).toContain('from "../_shared/authorize.ts"');
      expect(code).toMatch(/authorize\(req,\s*\{\s*requireRole:\s*"dev",\s*enforceServerSide:\s*true(,\s*requireAal2:\s*true)?\s*\}\)/);
      expect(code).toMatch(/if \(!auth\.ok\) return log\.respond\(auth\.response\)/);
    });
  }

  it('sicoob-seed exige também aal2 (a UI, o SICOOB_TESTING.md e o manifesto prometem dev + segundo fator)', () => {
    expect(source('sicoob-seed')).toMatch(
      /authorize\(req,\s*\{\s*requireRole:\s*"dev",\s*enforceServerSide:\s*true,\s*requireAal2:\s*true\s*\}\)/,
    );
  });

  it('sicoob-seed nunca apaga contas existentes: sem a RPC de cleanup, só redefine a senha', () => {
    const code = source('sicoob-seed');
    expect(code).not.toContain('cleanup_test_auth_orphans');
    expect(code).toContain('auth.admin.getUserById');
    expect(code).toContain('auth.admin.updateUserById');
    expect(code).not.toContain('orphans_removed');
  });

  it('não mantém senhas previsíveis como fallback no código', () => {
    const primarySeed = source('sicoob-seed');
    const qaSeed = source('sicoob-seed-qa');
    expect(primarySeed).not.toMatch(/SICOOB_TEST_USER_PASSWORD"\)\s*\|\|\s*["']/);
    expect(primarySeed).toContain('test_password_not_configured');
    expect(qaSeed).not.toMatch(/const\s+QA_PASSWORD\s*=\s*["']/);
    expect(qaSeed).toContain('qa_password_not_configured');
  });

  it('sicoob-seed usa CORS por origem e grava a auditoria com as colunas reais de admin_audit_log', () => {
    const code = source('sicoob-seed');
    // O botão de /admin/qa/preflight chama do navegador: nada de "*".
    expect(code).not.toContain('"Access-Control-Allow-Origin": "*"');
    expect(code).toContain('getCorsHeaders(req)');
    // admin_audit_log exige user_id e resource_type e não tem entity_type.
    expect(code).not.toContain('entity_type');
    expect(code).toMatch(/user_id:\s*auth\.user\.id/);
    expect(code).toMatch(/resource_type:\s*"system_seed"/);
  });

  it('a UI só chama sicoob-seed por runFixedUsersSeed e o card exige confirmação', () => {
    const lib = readFileSync(resolve(process.cwd(), 'src/lib/qa-seed.ts'), 'utf8');
    expect(lib).toContain('invoke("sicoob-seed", { body: {} })');
    const card = readFileSync(resolve(process.cwd(), 'src/pages/admin/qa/FixedUsersSeedCard.tsx'), 'utf8');
    expect(card).toContain('AlertDialogAction');
    expect(card).toContain('runFixedUsersSeed');
    const preflight = readFileSync(resolve(process.cwd(), 'src/pages/admin/qa/PreflightPage.tsx'), 'utf8');
    expect(preflight).toContain('<FixedUsersSeedCard />');
  });

  it('diagnóstico desativado não expõe nenhum metadado', () => {
    // QA-40: a rotina é 410; o teste antigo guardava o corpo do diagnóstico
    // sanitizado. O que precisa continuar verdadeiro é que nada de chave,
    // e-mail ou projeto saia da fonte publicada.
    const code = source('sicoob-seed-debug');
    expect(code).not.toContain('sample_emails');
    expect(code).not.toContain('service_key_ref');
    expect(code).not.toContain('service_key_len');
    expect(code).not.toContain('project_ref_from_url');
    expect(code).not.toContain('auth.admin');
  });
});
