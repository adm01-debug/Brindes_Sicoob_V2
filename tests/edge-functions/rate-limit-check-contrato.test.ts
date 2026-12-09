/**
 * rate-limit-check: contagem durável na RPC check_rate_limit (mesma de runBotProtection),
 * contrato JSON/429 preservado e fail-open. Antes era um Map em memória que zerava a cada
 * cold start e, portanto, não limitava de fato no Supabase.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  RATE_LIMITS,
  interpretRpcResult,
  rateLimitClientIp,
  rateLimitStoreEndpoint,
  rpcArgs,
} from '../../supabase/functions/rate-limit-check/contract';

const ROOT = resolve(__dirname, '../..');
const fonte = readFileSync(resolve(ROOT, 'supabase/functions/rate-limit-check/index.ts'), 'utf8');
const manifesto = readFileSync(resolve(ROOT, 'supabase/functions/_shared/edge-authz-manifest.ts'), 'utf8');

describe('rate-limit-check (contrato puro)', () => {
  it('mantém os limites originais por endpoint', () => {
    expect(RATE_LIMITS).toEqual({
      login: { maxRequests: 20, windowSeconds: 60 },
      api: { maxRequests: 100, windowSeconds: 60 },
      ai: { maxRequests: 20, windowSeconds: 60 },
      approval: { maxRequests: 5, windowSeconds: 60 },
    });
  });

  it('monta os argumentos da RPC com chave própria e bloqueio de uma janela', () => {
    expect(rateLimitStoreEndpoint('login')).toBe('rate-limit-check:login');
    expect(rpcArgs('login', '1.2.3.4')).toEqual({
      _identifier: '1.2.3.4',
      _endpoint: 'rate-limit-check:login',
      _max_requests: 20,
      _window_seconds: 60,
      _block_duration_seconds: 60,
    });
  });

  it('permitido: remaining vem da RPC e resetAt é agora + janela', () => {
    const d = interpretRpcResult({ allowed: true, count: 2, limit: 20, remaining: 3 }, 'login', 1_000);
    expect(d).toMatchObject({ allowed: true, remaining: 3, retryAfter: 0, resetAtMs: 61_000, limit: 20 });
  });

  it('bloqueado: remaining 0 e retryAfter limitado a uma janela', () => {
    const d = interpretRpcResult({ allowed: false, reason: 'blocked', retry_after_seconds: 3600 }, 'login', 1_000);
    expect(d).toMatchObject({ allowed: false, remaining: 0, retryAfter: 60, resetAtMs: 61_000 });
    const curto = interpretRpcResult({ allowed: false, retry_after_seconds: 0 }, 'approval', 0);
    expect(curto.retryAfter).toBe(1);
  });

  it('retorno vazio da RPC não bloqueia', () => {
    expect(interpretRpcResult(null, 'ai', 0)).toMatchObject({ allowed: true, remaining: 19 });
  });
});

describe('rate-limit-check (IP do cliente)', () => {
  const h = (o: Record<string, string>) => new Headers(o);

  it('cf-connecting-ip vence x-real-ip e x-forwarded-for', () => {
    expect(
      rateLimitClientIp(h({ 'cf-connecting-ip': '1.1.1.1', 'x-real-ip': '2.2.2.2', 'x-forwarded-for': '9.9.9.9' })),
    ).toBe('1.1.1.1');
  });

  it('x-real-ip vence x-forwarded-for forjado', () => {
    expect(rateLimitClientIp(h({ 'x-real-ip': '2.2.2.2', 'x-forwarded-for': '9.9.9.9, 3.3.3.3' }))).toBe('2.2.2.2');
  });

  it('sem os outros, usa o primeiro valor de x-forwarded-for; sem nada, unknown', () => {
    expect(rateLimitClientIp(h({ 'x-forwarded-for': ' 3.3.3.3 , 4.4.4.4' }))).toBe('3.3.3.3');
    expect(rateLimitClientIp(h({}))).toBe('unknown');
  });
});

describe('rate-limit-check (fonte)', () => {
  it('deriva o IP pelo helper local e não por getClientIp', () => {
    expect(fonte).toContain('rateLimitClientIp(req.headers)');
    expect(fonte).not.toContain('getClientIp');
  });

  it('conta via RPC durável e não usa mais Map em memória', () => {
    expect(fonte).toContain("admin.rpc('check_rate_limit'");
    expect(fonte).not.toContain('new Map');
  });

  it('429 com Retry-After e cabeçalhos X-RateLimit-*', () => {
    expect(fonte).toContain('status: 429');
    expect(fonte).toContain("'Retry-After'");
    expect(fonte).toContain("'X-RateLimit-Limit'");
  });

  it('fail-open: erro da RPC e exceção respondem allowed:true', () => {
    const aposRpc = fonte.slice(fonte.indexOf('if (error) {'));
    expect(aposRpc.slice(0, 400)).toContain('allowed: true');
    expect(fonte.slice(fonte.indexOf('} catch (error'))).toContain('allowed: true');
  });

  it('endpoint inválido responde 400 e continua público no manifesto', () => {
    expect(fonte).toContain('status: 400');
    expect(manifesto).toMatch(/"rate-limit-check": \{ category: "public"/);
  });

  it('não devolve o IP do cliente no corpo da resposta', () => {
    const corpos = fonte.match(/JSON\.stringify\(\{[^}]*\}/g) ?? [];
    expect(corpos.join('')).not.toContain('clientIP');
  });
});
