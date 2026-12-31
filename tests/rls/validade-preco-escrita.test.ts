/**
 * Escrita de product_price_freshness_overrides no mesmo recorte da rota
 * /admin/validade-precos (supervisor ou acima).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const FILE = 'supabase/migrations/20261226160000_validade_preco_escrita_supervisor.sql';
const sql = readFileSync(FILE, 'utf8');
const code = sql.replace(/^\s*--.*$/gm, '');

describe('RLS de escrita da validade de preço', () => {
  it.each(['insert', 'update'])('policy de %s usa o helper semântico', (op) => {
    const policy = code.slice(code.indexOf(`CREATE POLICY "pfo_${op}_supervisor"`)).split(';')[0];
    expect(policy).toContain('public.is_supervisor_or_above((SELECT auth.uid()))');
    expect(policy).toMatch(/TO authenticated/);
  });

  it('remove as policies so-admin de insercao e edicao', () => {
    for (const op of ['insert', 'update']) {
      expect(code).toContain(`DROP POLICY IF EXISTS "Admins can ${op} freshness overrides"`);
    }
    expect(code).not.toMatch(/has_role|USING \(true\)|FOR SELECT|TO anon|BEGIN|COMMIT/);
  });

  it('nao libera exclusao para ninguem', () => {
    // Regra do dono: nada se apaga. A policy de DELETE existente fica intocada.
    expect(code).not.toMatch(/FOR DELETE|pfo_delete_supervisor|Admins can delete/);
  });

  it('está na allowlist com o sha do arquivo', () => {
    const allow = readFileSync('scripts/db/apply-sicoob-migrations.mjs', 'utf8');
    const sha = createHash('sha256').update(sql).digest('hex');
    expect(allow).toContain(`file: "${FILE}",\n    sha256: "${sha}"`);
  });
});
