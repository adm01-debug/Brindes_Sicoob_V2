/**
 * RLS — `redeem_coupon` não pode ser chamável por PUBLIC/anon.
 *
 * `REVOKE ... FROM anon` (migration 20261207120000) não basta: o EXECUTE nasce em PUBLIC.
 * A migration 20261209230000 revoga de PUBLIC e anon e concede só a authenticated e service_role.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const SQL = readFileSync('supabase/migrations/20261209230000_redeem_coupon_revoga_execute_de_public.sql', 'utf8')
  .replace(/^--.*$/gm, '');
const ASSINATURA = 'public\\.redeem_coupon\\(text, numeric, uuid, uuid, text\\)';

describe('EXECUTE de redeem_coupon', () => {
  it('revoga de PUBLIC e anon', () => {
    expect(SQL).toMatch(new RegExp(`REVOKE ALL ON FUNCTION ${ASSINATURA} FROM PUBLIC, anon;`));
  });

  it('concede apenas a authenticated e service_role', () => {
    expect(SQL).toMatch(new RegExp(`GRANT EXECUTE ON FUNCTION ${ASSINATURA} TO authenticated, service_role;`));
    expect(SQL).not.toMatch(/GRANT[^;]*\sTO\s[^;]*\b(anon|PUBLIC)\b/i);
  });

  it('não altera o corpo da função nem dado', () => {
    expect(SQL).not.toMatch(/CREATE (OR REPLACE )?FUNCTION|DROP |DELETE |INSERT |UPDATE /i);
  });
});
