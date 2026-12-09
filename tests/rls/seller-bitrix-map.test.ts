/**
 * RLS — seller_bitrix_map (EDG-12)
 *
 * Contrato da migration `20261209180000_seller_bitrix_map_vinculo_vendedor_crm.sql`:
 * só `can_manage_connections()` lê e escreve (vendedor não enxerga o vínculo dos outros),
 * anon sem acesso, `auth.uid()` sempre embrulhado em SELECT e a edge lê com service_role.
 * O comportamento real foi exercitado num Postgres 16 descartável na PR; este teste
 * impede que o arquivo regrida sem ninguém ver.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const SQL = readFileSync(
  'supabase/migrations/20261209180000_seller_bitrix_map_vinculo_vendedor_crm.sql',
  'utf8',
);
const SQL_SEM_COMENTARIO = SQL.replace(/^--.*$/gm, '');

describe('seller_bitrix_map: tabela e grants', () => {
  it('RLS ligada', () => {
    expect(SQL_SEM_COMENTARIO).toMatch(/ALTER TABLE public\.seller_bitrix_map ENABLE ROW LEVEL SECURITY/);
  });

  it('PUBLIC e anon sem nada; authenticated só por RLS; service_role total', () => {
    expect(SQL_SEM_COMENTARIO).toMatch(/REVOKE ALL ON TABLE public\.seller_bitrix_map FROM PUBLIC/);
    expect(SQL_SEM_COMENTARIO).toMatch(/REVOKE ALL ON TABLE public\.seller_bitrix_map FROM anon/);
    expect(SQL_SEM_COMENTARIO).toMatch(/GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public\.seller_bitrix_map TO authenticated/);
    expect(SQL_SEM_COMENTARIO).toMatch(/GRANT ALL ON TABLE public\.seller_bitrix_map TO service_role/);
  });

  it('chave é o e-mail em minúsculas e o ID do Bitrix é positivo', () => {
    expect(SQL_SEM_COMENTARIO).toMatch(/email text PRIMARY KEY[\s\S]*?email = lower\(btrim\(email\)\)/);
    expect(SQL_SEM_COMENTARIO).toMatch(/bitrix_seller_id integer NOT NULL CHECK \(bitrix_seller_id > 0\)/);
  });

  it('semeia os 7 vendedores do mapa antigo sem sobrescrever ajuste do painel', () => {
    const inserts = SQL_SEM_COMENTARIO.match(/\('[a-z0-9.]+@promobrindes\.com\.br', \d+\)/g) ?? [];
    expect(inserts).toHaveLength(7);
    expect(SQL_SEM_COMENTARIO).toMatch(/ON CONFLICT \(email\) DO NOTHING/);
  });
});

describe('seller_bitrix_map: policies', () => {
  const policies = SQL_SEM_COMENTARIO.match(/CREATE POLICY[\s\S]*?;/g) ?? [];

  it('uma policy por comando (SELECT, INSERT, UPDATE, DELETE), todas para authenticated', () => {
    expect(policies).toHaveLength(4);
    for (const cmd of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
      expect(policies.filter((p) => new RegExp(`FOR ${cmd} TO authenticated`).test(p))).toHaveLength(1);
    }
  });

  it('todas usam o helper semântico can_manage_connections', () => {
    for (const policy of policies) {
      expect(policy).toMatch(/public\.can_manage_connections\(\(SELECT auth\.uid\(\)\)\)/);
    }
  });

  it('nunca usa auth.uid() cru, has_role cru nem USING (true)', () => {
    expect(SQL_SEM_COMENTARIO.replace(/\(SELECT auth\.uid\(\)\)/g, '')).not.toMatch(/auth\.(uid|role|jwt)\(\)/);
    expect(SQL_SEM_COMENTARIO).not.toMatch(/has_role\s*\(/i);
    expect(SQL_SEM_COMENTARIO).not.toMatch(/USING\s*\(\s*true\s*\)/i);
  });

  it('escrita exige updated_by igual ao próprio usuário (sem autoria forjada)', () => {
    const writers = policies.filter((p) => /FOR (INSERT|UPDATE)/.test(p));
    expect(writers).toHaveLength(2);
    for (const policy of writers) {
      expect(policy).toMatch(/updated_by IS NOT DISTINCT FROM \(SELECT auth\.uid\(\)\)/);
    }
  });
});

describe('seller_bitrix_map: a edge lê o vínculo do banco, não do código', () => {
  const edge = readFileSync('supabase/functions/sync-quote-bitrix/index.ts', 'utf8');

  it('consulta a tabela com service_role e não tem mais o mapa fixo', () => {
    expect(edge).toMatch(/auth\.supabaseAdmin\s*\.from\("seller_bitrix_map"\)/);
    expect(edge).not.toContain('SELLER_EMAIL_MAP');
  });
});
