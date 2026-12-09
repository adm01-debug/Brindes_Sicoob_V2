/**
 * Contrato (por fonte) da edge `auth-integrity-check`: só dev com aal2, limite de 20 e-mails,
 * 400 para entrada inválida e 500 para falha da RPC, sem vazar user_id.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '../..');
const fonte = readFileSync(resolve(ROOT, 'supabase/functions/auth-integrity-check/index.ts'), 'utf8');
const manifesto = readFileSync(resolve(ROOT, 'supabase/functions/_shared/edge-authz-manifest.ts'), 'utf8');

describe('auth-integrity-check (fonte)', () => {
  it('exige papel dev e sessão aal2', () => {
    expect(fonte).toMatch(/authorize\(req, \{ requireRole: "dev", requireAal2: true \}\)/);
  });

  it('está no manifesto como dev', () => {
    expect(manifesto).toMatch(/"auth-integrity-check": \{ category: "dev"/);
  });

  it('limita a 20 e-mails de até 254 caracteres e recusa lista vazia', () => {
    expect(fonte).toContain('emails.length > 20');
    expect(fonte).toContain('emails.length === 0');
    expect(fonte).toContain('email.length <= 254');
  });

  it('entrada inválida devolve 400 e falha de RPC devolve 500', () => {
    expect(fonte).toMatch(/status: 400/);
    expect(fonte).toMatch(/status: 500/);
    // o catch genérico (falha da RPC) não pode mais responder 400
    const catchBloco = fonte.slice(fonte.indexOf('} catch (err)'));
    expect(catchBloco).toContain('status: 500');
    expect(catchBloco).not.toContain('status: 400');
  });

  it('só devolve o veredito: nunca user_id', () => {
    expect(fonte).not.toContain('user_id');
    expect(fonte).toContain('"Inexistente"');
    expect(fonte).toContain('"Órfão (sem identidades)"');
  });

  it('usa a RPC somente-leitura get_test_auth_integrity, não a de limpeza', () => {
    expect(fonte).toContain('get_test_auth_integrity');
    expect(fonte).not.toContain('cleanup_test_auth_orphans');
  });
});
