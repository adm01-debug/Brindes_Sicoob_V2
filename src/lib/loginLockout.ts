import { supabase } from '@/integrations/supabase/client';

/**
 * Bloqueio de força bruta decidido pelo servidor (EXT-AUD10-07).
 *
 * A contagem local em `sessionStorage` (`useLoginRateLimit`) some ao trocar de
 * aba ou navegador. Esta consulta usa `login_attempts` — histórico durável e
 * já indexado por e-mail/data — para que o bloqueio acompanhe a conta.
 *
 * Fail-open de propósito: sem resposta do servidor o login não pode ser barrado
 * para todo mundo; o limite local continua valendo como primeira barreira.
 */
export interface ServerLoginLockout {
  locked: boolean;
  remainingSeconds: number;
}

export async function checkServerLoginLockout(email: string): Promise<ServerLoginLockout> {
  try {
    const { data, error } = await supabase.functions.invoke('log-login-attempt', {
      body: { mode: 'check', email },
    });
    if (error) return { locked: false, remainingSeconds: 0 };
    const payload = (data ?? {}) as { locked?: boolean; remainingSeconds?: number };
    if (payload.locked !== true) return { locked: false, remainingSeconds: 0 };
    return {
      locked: true,
      remainingSeconds: Math.max(1, Math.round(payload.remainingSeconds ?? 300)),
    };
  } catch {
    return { locked: false, remainingSeconds: 0 };
  }
}
