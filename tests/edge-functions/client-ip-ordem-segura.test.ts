/**
 * SEC: o IP usado em decisão de segurança (rate limit, bloqueio, allowlist de
 * login, auditoria) tem de vir do cabeçalho que a borda escreve. Antes,
 * `x-forwarded-for` — que o cliente inicia — era lido primeiro, então o
 * atacante escolhia a identidade contada e registrada.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { findClientIp, getClientIp } from '../../supabase/functions/_shared/client-ip';

const ROOT = resolve(__dirname, '../..');
const req = (headers: Record<string, string>) => new Request('https://edge.test/', { headers });

describe('client-ip (ordem segura)', () => {
  it('ignora o x-forwarded-for forjado quando a borda mandou cf-connecting-ip', () => {
    const pedido = req({
      'cf-connecting-ip': '203.0.113.7',
      'x-real-ip': '198.51.100.4',
      'x-forwarded-for': '1.2.3.4, 203.0.113.7',
    });
    expect(getClientIp(pedido)).toBe('203.0.113.7');
  });

  it('sem cf-connecting-ip, x-real-ip vence o x-forwarded-for', () => {
    const pedido = req({ 'x-real-ip': '198.51.100.4', 'x-forwarded-for': '1.2.3.4' });
    expect(getClientIp(pedido)).toBe('198.51.100.4');
  });

  it('só com x-forwarded-for, usa o primeiro valor com trim', () => {
    const pedido = req({ 'x-forwarded-for': '  203.0.113.9 , 10.0.0.1' });
    expect(getClientIp(pedido)).toBe('203.0.113.9');
  });

  it('sem cabeçalho nenhum: findClientIp é nulo e getClientIp é "unknown"', () => {
    expect(findClientIp(req({}))).toBeNull();
    expect(getClientIp(req({}))).toBe('unknown');
  });

  it('os pontos de decisão derivam o IP deste helper, não do header cru', () => {
    for (const arquivo of [
      'supabase/functions/_shared/bot-protection.ts',
      'supabase/functions/_shared/public-endpoint-guard.ts',
      'supabase/functions/_shared/rate-limiter.ts',
      'supabase/functions/_shared/audit-log.ts',
      'supabase/functions/pre-login-ip-check/index.ts',
    ]) {
      const fonte = readFileSync(resolve(ROOT, arquivo), 'utf8');
      expect(fonte, arquivo).toContain('client-ip.ts');
      expect(fonte, arquivo).not.toContain("get('x-forwarded-for')");
      expect(fonte, arquivo).not.toContain('get("x-forwarded-for")');
    }
  });
});
