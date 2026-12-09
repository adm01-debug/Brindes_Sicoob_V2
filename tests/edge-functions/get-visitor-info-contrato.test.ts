/**
 * get-visitor-info: fonte confiável de IP/cidade/país para o front (substitui ipify/ipapi,
 * bloqueados pela CSP). Trava o que a LGPD e o PLC-38 exigem: só ip/city/country_code e
 * rate limit antes de qualquer consulta paga.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '../..');
const fonte = readFileSync(resolve(ROOT, 'supabase/functions/get-visitor-info/index.ts'), 'utf8');
const vercel = readFileSync(resolve(ROOT, 'vercel.json'), 'utf8');
const headers = readFileSync(resolve(ROOT, 'public/_headers'), 'utf8');

describe('get-visitor-info (fonte)', () => {
  it('lê o IP do cabeçalho do proxy, não do corpo', () => {
    expect(fonte).toContain("req.headers.get('x-forwarded-for')");
    expect(fonte).not.toContain('req.json');
  });

  it('aplica o rate limit PLC-38 antes de consultar o ipwho.is', () => {
    expect(fonte.indexOf('runBotProtection(req')).toBeGreaterThan(-1);
    expect(fonte.indexOf('runBotProtection(req')).toBeLessThan(fonte.indexOf('https://ipwho.is'));
    expect(fonte).toContain('maxRequests: 30');
  });

  it('responde só ip, city e country_code', () => {
    expect(fonte).toContain('JSON.stringify({ ip, city, country_code: countryCode })');
  });

  it('falha de geolocalização não derruba a resposta (devolve só o IP)', () => {
    expect(fonte).toContain('Geo lookup failed, still return IP');
  });
});

describe('CSP não libera os provedores de IP de terceiros (a ligação passa pela edge)', () => {
  it.each([['vercel.json', vercel], ['public/_headers', headers]])('%s', (_nome, texto) => {
    expect(texto).not.toContain('api.ipify.org');
    expect(texto).not.toContain('ipapi.co');
  });
});

describe('o front não consulta provedores de IP diretamente', () => {
  it.each(['src/hooks/useIPValidation.ts', 'src/hooks/useGeoBlocking.ts', 'src/hooks/useAllowedIPs.ts'])('%s', (arquivo) => {
    const codigo = readFileSync(resolve(ROOT, arquivo), 'utf8');
    expect(codigo).not.toMatch(/https?:\/\/(api\.ipify|ipapi)/);
    expect(codigo).not.toContain('fetch(');
    expect(codigo).toContain('@/lib/visitorInfo');
  });
});
