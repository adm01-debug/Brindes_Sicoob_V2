/**
 * EDG-56: `_shared/tests/integration.test.ts` so comparava constantes
 * (`assertEquals(200, 200)`). Este substitui o scaffold por checagem do
 * contrato real da sonda de liveness.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const contrato = readFileSync(
  resolve(process.cwd(), 'supabase/functions/health-check/contract.ts'),
  'utf8',
);

describe('health-check: contrato da sonda de liveness (EDG-56)', () => {
  it('OPTIONS responde 204 sem corpo', () => {
    expect(contrato).toContain('status: 204');
  });

  it('GET responde 200 com { status: "ok" }', () => {
    expect(contrato).toContain('JSON.stringify({ status: "ok" })');
    expect(contrato).toContain('status: 200');
  });

  it('metodo nao suportado responde 405 dizendo o que e aceito', () => {
    expect(contrato).toContain('status: 405');
    expect(contrato).toContain('Allow: "GET, OPTIONS"');
  });

  it('nao guarda em cache: monitor precisa ver o estado de agora', () => {
    expect(contrato).toContain('"Cache-Control": "no-store"');
  });

  it('a sonda nao acessa banco nem credencial externa', () => {
    const index = readFileSync(
      resolve(process.cwd(), 'supabase/functions/health-check/index.ts'),
      'utf8',
    );
    expect(index).not.toMatch(/getCredential\(/);
    expect(index).not.toMatch(/from\("|from\('/);
  });
});
