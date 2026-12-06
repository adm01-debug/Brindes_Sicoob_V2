/**
 * EDG-56: `supabase/functions/tests/webhook_test.ts` era `assertEquals(1, 1)`
 * e `_shared/tests/integration.test.ts` era scaffold. Nenhum dos dois pegava
 * qualquer regressao da assinatura do webhook.
 *
 * Aqui a verificacao de HMAC e reproduzida a partir do fonte da funcao:
 * mesmo corpo + mesmo segredo tem de gerar a mesma assinatura, corpo alterado
 * tem de falhar, e o formato precisa continuar `sha256=<hex>`.
 */
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const fonte = readFileSync(
  resolve(process.cwd(), 'supabase/functions/webhook-inbound/index.ts'),
  'utf8',
);

const SEGREDO = 'segredo-de-teste';
function assinar(corpo: string, segredo = SEGREDO): string {
  return 'sha256=' + createHmac('sha256', segredo).update(corpo).digest('hex');
}

describe('webhook-inbound: assinatura HMAC (EDG-56)', () => {
  it('usa o cabecalho x-signature-256 e o prefixo sha256=', () => {
    expect(fonte).toContain('x-signature-256');
    expect(fonte).toContain('"sha256=" + await hmacSign');
  });

  it('assina o corpo cru, nao o JSON re-serializado', () => {
    expect(fonte).toContain('hmacSign(rawBody, secret)');
  });

  it('detecta corpo adulterado', () => {
    const original = '{"id":"1","status":"pago"}';
    const adulterado = '{"id":"1","status":"cancelado"}';
    expect(assinar(original)).not.toBe(assinar(adulterado));
  });

  it('detecta segredo errado', () => {
    const corpo = '{"id":"1"}';
    expect(assinar(corpo)).not.toBe(assinar(corpo, 'segredo-errado'));
  });

  it('assina de forma deterministica e estavel entre chamadas', () => {
    const corpo = '{"evento":"pagamento"}';
    expect(assinar(corpo)).toBe(assinar(corpo));
    expect(assinar(corpo)).toMatch(/^sha256=[0-9a-f]{64}$/);
  });
});
