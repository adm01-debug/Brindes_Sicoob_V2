// supabase/functions/_shared/rate-limiter.ts

import { findClientIp } from "./client-ip.ts";

interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
  keyPrefix?: string;
}

// Cache em memória simples (para Edge Functions)
const requestCounts = new Map<string, { count: number; resetAt: number }>();

export class RateLimiter {
  constructor(private config: RateLimitConfig) {}

  async check(identifier: string): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
    const key = `${this.config.keyPrefix || 'rl'}:${identifier}`;
    const now = Date.now();
    
    let record = requestCounts.get(key);

    // Resetar se janela expirou
    if (!record || now > record.resetAt) {
      record = {
        count: 0,
        resetAt: now + this.config.windowMs
      };
    }

    record.count++;
    requestCounts.set(key, record);

    // Limpar registros antigos periodicamente
    if (Math.random() < 0.01) {
      this.cleanup();
    }

    const allowed = record.count <= this.config.maxRequests;
    const remaining = Math.max(0, this.config.maxRequests - record.count);

    return {
      allowed,
      remaining,
      resetAt: record.resetAt
    };
  }

  private cleanup() {
    const now = Date.now();
    for (const [key, record] of requestCounts.entries()) {
      if (now > record.resetAt) {
        requestCounts.delete(key);
      }
    }
  }
}

// Rate limiters pré-configurados
export const rateLimiters = {
  // IA endpoints: 20 req/min por usuário
  ai: new RateLimiter({
    maxRequests: 20,
    windowMs: 60 * 1000,
    keyPrefix: 'ai'
  }),

  // Busca: 100 req/min por usuário
  search: new RateLimiter({
    maxRequests: 100,
    windowMs: 60 * 1000,
    keyPrefix: 'search'
  }),

  // Aprovação: 5 req/min por token (evitar brute force)
  approval: new RateLimiter({
    maxRequests: 5,
    windowMs: 60 * 1000,
    keyPrefix: 'approval'
  }),

  // Catálogo externo: 60 req/min por usuário. O catálogo é banco de terceiro
  // (`doufsxqlfjyuvxuezpln`), consultado com service_role nosso: sem teto, um
  // usuário autenticado martelava a origem em nome do portal inteiro.
  catalogo: new RateLimiter({
    maxRequests: 60,
    windowMs: 60 * 1000,
    keyPrefix: 'catalogo'
  })
};

// Middleware helper
export async function applyRateLimit(
  req: Request,
  limiter: RateLimiter,
  getIdentifier: (req: Request) => string = (r) => findClientIp(r) ?? 'anonymous',
  // Cabeçalhos a juntar na resposta 429 — use para o CORS em endpoint chamado
  // pelo navegador; sem ele o browser não consegue ler o corpo do 429.
  extraHeaders: Record<string, string> = {}
): Promise<Response | null> {
  const identifier = getIdentifier(req);
  const result = await limiter.check(identifier);

  if (!result.allowed) {
    return new Response(
      JSON.stringify({
        error: 'Too Many Requests',
        message: 'Rate limit exceeded. Please try again later.',
        remaining: result.remaining,
        resetAt: new Date(result.resetAt).toISOString()
      }),
      {
        status: 429,
        headers: {
          ...extraHeaders,
          'Content-Type': 'application/json',
          'X-RateLimit-Limit': limiter['config'].maxRequests.toString(),
          'X-RateLimit-Remaining': result.remaining.toString(),
          'X-RateLimit-Reset': result.resetAt.toString(),
          'Retry-After': Math.ceil((result.resetAt - Date.now()) / 1000).toString()
        }
      }
    );
  }

  // Adicionar headers de rate limit mesmo quando permitido
  return null; // null = allowed, continue processing
}
