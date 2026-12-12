import { supabase } from '@/integrations/supabase/client';

export type PreLoginIpCheckResult = { allowed: boolean; reason: string };

/**
 * DOC-05: consulta a edge `pre-login-ip-check` ANTES de signInWithPassword,
 * para que o veredito já exista quando o `password_verification_hook`
 * (Postgres, roda antes da emissão do token) for consultado.
 *
 * Fail-open aqui no cliente: se a edge falhar, o login segue normalmente —
 * quem bloqueia de verdade, com fail-closed, é o hook no servidor (sem
 * veredito fresco, ele rejeita a emissão do token quando a restrição de IP
 * estiver ativa). Esta chamada só melhora a UX (mensagem imediata) e
 * garante que o veredito está disponível quando a restrição estiver ligada.
 */
export async function checkPreLoginIp(email: string): Promise<PreLoginIpCheckResult> {
  try {
    const { data, error } = await supabase.functions.invoke('pre-login-ip-check', { body: { email } });
    if (error || !data) return { allowed: true, reason: 'indisponivel' };
    return { allowed: data.allowed !== false, reason: data.reason ?? 'ok' };
  } catch {
    return { allowed: true, reason: 'erro_cliente' };
  }
}
