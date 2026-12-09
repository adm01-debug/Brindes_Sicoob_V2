// Contrato puro (sem Deno/rede) da edge rate-limit-check, testável no Vitest.
// A contagem é durável: vive na RPC public.check_rate_limit (tabela
// request_rate_limits), a mesma usada por runBotProtection. O Map em memória
// anterior zerava a cada cold start/réplica e não limitava de fato.
//
// ESCOPO: a edge é pública e este check é apenas proteção de UX/anti-rajada no
// front (Auth.tsx consulta antes do signIn). NÃO substitui a proteção de força
// bruta do Supabase Auth (rate limit de login/GoTrue), que continua sendo a
// barreira real. O limite de 'login' é folgado (20/min por IP) para não travar
// usuário legítimo atrás de NAT compartilhado (agência/cooperativa).

export const RATE_LIMIT_ENDPOINTS = ['login', 'api', 'ai', 'approval'] as const;
export type RateLimitEndpoint = (typeof RATE_LIMIT_ENDPOINTS)[number];

export interface RateLimitConfig {
  maxRequests: number;
  windowSeconds: number;
}

export const RATE_LIMITS: Record<RateLimitEndpoint, RateLimitConfig> = {
  login: { maxRequests: 20, windowSeconds: 60 },
  api: { maxRequests: 100, windowSeconds: 60 },
  ai: { maxRequests: 20, windowSeconds: 60 },
  approval: { maxRequests: 5, windowSeconds: 60 },
};

/**
 * IP do cliente para o rate limit. Prioriza cabeçalhos definidos pela borda
 * (cf-connecting-ip, depois x-real-ip) e só então o primeiro valor de
 * x-forwarded-for, que o cliente consegue forjar. Helper local: não altera
 * getClientIp (_shared/bot-protection.ts), usado por runBotProtection.
 */
export function rateLimitClientIp(headers: { get(name: string): string | null }): string {
  const cf = headers.get('cf-connecting-ip')?.trim();
  if (cf) return cf;
  const real = headers.get('x-real-ip')?.trim();
  if (real) return real;
  const xff = headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return xff || 'unknown';
}

/** Endpoint gravado em request_rate_limits: prefixo evita colidir com runBotProtection. */
export function rateLimitStoreEndpoint(endpoint: RateLimitEndpoint): string {
  return `rate-limit-check:${endpoint}`;
}

/** Argumentos da RPC check_rate_limit. Bloqueio dura uma janela (retry curto). */
export function rpcArgs(endpoint: RateLimitEndpoint, identifier: string) {
  const config = RATE_LIMITS[endpoint];
  return {
    _identifier: identifier,
    _endpoint: rateLimitStoreEndpoint(endpoint),
    _max_requests: config.maxRequests,
    _window_seconds: config.windowSeconds,
    _block_duration_seconds: config.windowSeconds,
  };
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  /** Segundos até poder tentar de novo (só quando bloqueado). */
  retryAfter: number;
  /** Fim estimado da janela/bloqueio (epoch ms). */
  resetAtMs: number;
  limit: number;
}

interface RpcResult {
  allowed?: boolean;
  remaining?: number;
  retry_after_seconds?: number;
}

/**
 * Converte o retorno da RPC no contrato JSON da edge.
 * `resetAtMs` é uma estimativa: a RPC não devolve o início da janela, então
 * quando permitido usa-se agora + janela (limite superior).
 */
export function interpretRpcResult(
  data: unknown,
  endpoint: RateLimitEndpoint,
  nowMs: number,
): RateLimitDecision {
  const config = RATE_LIMITS[endpoint];
  const result = (data ?? {}) as RpcResult;
  if (result.allowed === false) {
    const retryAfter = Math.max(1, Math.min(Math.trunc(result.retry_after_seconds ?? config.windowSeconds), config.windowSeconds));
    return {
      allowed: false,
      remaining: 0,
      retryAfter,
      resetAtMs: nowMs + retryAfter * 1000,
      limit: config.maxRequests,
    };
  }
  const remaining = Math.max(0, Math.trunc(result.remaining ?? config.maxRequests - 1));
  return {
    allowed: true,
    remaining,
    retryAfter: 0,
    resetAtMs: nowMs + config.windowSeconds * 1000,
    limit: config.maxRequests,
  };
}
