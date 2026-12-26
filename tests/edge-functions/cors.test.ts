import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getCorsHeaders } from '../../supabase/functions/_shared/cors';

describe('allowlist CORS das Edge Functions', () => {
  it.each([
    'https://brindes-sicoob-v2.vercel.app',
    'https://brindes-sicoob-v2-nwmn9rhoe-juca1.vercel.app',
  ])('aceita a origem Vercel do próprio portal: %s', (origin) => {
    const headers = getCorsHeaders(new Request('https://edge.invalid', {
      headers: { Origin: origin },
    }));

    expect(headers['Access-Control-Allow-Origin']).toBe(origin);
  });

  it.each([
    'https://outro-projeto.vercel.app',
    'https://brindes-sicoob-v2.vercel.app.atacante.invalid',
    'https://atacante.lovable.app',
    'https://qualquer-outro.lovableproject.com',
    'https://id-preview--00000000-0000-0000-0000-000000000000.lovable.app',
  ])('não abre a allowlist para origens externas: %s', (origin) => {
    const headers = getCorsHeaders(new Request('https://edge.invalid', {
      headers: { Origin: origin },
    }));

    // EDG-39: a origem desconhecida não recebe header nenhum. Antes ela recebia
    // o fallback da Lovable, que "bloqueava" o browser mas anunciava a origem do
    // app que estamos retirando — em toda função sem Origin reconhecida.
    expect(headers['Access-Control-Allow-Origin']).toBeUndefined();
  });

  it('requisição sem Origin também não recebe Access-Control-Allow-Origin', () => {
    const headers = getCorsHeaders(new Request('https://edge.invalid'));

    expect(headers['Access-Control-Allow-Origin']).toBeUndefined();
  });

  it.each([
    'https://id-preview--fe8e4c8b-66f6-4a3b-bbec-0366e2d42e04.lovable.app',
    'https://fe8e4c8b-66f6-4a3b-bbec-0366e2d42e04.lovableproject.com',
    'https://vamos-build-awesome.lovable.app',
  ])('mantém os previews do próprio projeto aceitos: %s', (origin) => {
    const headers = getCorsHeaders(new Request('https://edge.invalid', {
      headers: { Origin: origin },
    }));

    expect(headers['Access-Control-Allow-Origin']).toBe(origin);
  });
});

describe('cleanup-notifications: fim do curinga CORS (EDG-39)', () => {
  const codigo = readFileSync(
    resolve(process.cwd(), 'supabase/functions/cleanup-notifications/index.ts'),
    'utf8',
  );

  it('usa getCorsHeaders(req) e não traz Access-Control-Allow-Origin: *', () => {
    expect(codigo).not.toMatch(/Access-Control-Allow-Origin['"]\s*:\s*['"]\*['"]/);
    expect(codigo).toContain('getCorsHeaders(req)');
  });
});
