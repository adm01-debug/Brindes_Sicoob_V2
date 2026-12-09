import { supabase } from '@/integrations/supabase/client';

export type RateLimitCheckEndpoint = 'login' | 'approval';

export type RateLimitCheckResult = { allowed: true } | { allowed: false; retryAfterSeconds: number };

const DEFAULT_RETRY_SECONDS = 60;

async function retryAfterFromError(error: unknown): Promise<number | null> {
  const context = (error as { context?: unknown } | null)?.context;
  if (!(context instanceof Response) || context.status !== 429) return null;
  const header = Number(context.headers.get('Retry-After'));
  if (Number.isFinite(header) && header > 0) return Math.ceil(header);
  const body = (await context.json().catch(() => null)) as { retryAfter?: unknown } | null;
  const fromBody = Number(body?.retryAfter);
  return Number.isFinite(fromBody) && fromBody > 0 ? Math.ceil(fromBody) : DEFAULT_RETRY_SECONDS;
}

/**
 * Consulta a edge `rate-limit-check` (contagem durável por IP, no servidor).
 * É apenas UX: a barreira real continua no servidor. Fail-open: qualquer falha
 * que não seja um 429 explícito libera, para nunca travar o acesso por
 * indisponibilidade do serviço.
 */
export async function checkRateLimit(endpoint: RateLimitCheckEndpoint): Promise<RateLimitCheckResult> {
  try {
    const { error } = await supabase.functions.invoke('rate-limit-check', { body: { endpoint } });
    if (!error) return { allowed: true };
    const retryAfterSeconds = await retryAfterFromError(error);
    return retryAfterSeconds === null ? { allowed: true } : { allowed: false, retryAfterSeconds };
  } catch {
    return { allowed: true };
  }
}
