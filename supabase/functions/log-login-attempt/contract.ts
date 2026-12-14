// Contrato puro (sem Deno/rede) da edge log-login-attempt, testável no Vitest.
//
// EXT-AUD10-07: antes a edge gravava o que o navegador mandava — `ip_address`
// podia ser o literal "client" e `success` vinha do cliente, então o log podia
// ser forjado para esconder força bruta. Aqui ficam as duas decisões que o
// servidor passa a tomar sozinho:
//
//  1. `success` só é verdadeiro quando existe sessão válida do MESMO e-mail —
//     a edge prova isso com `auth.getUser(token)`, nunca com o corpo.
//  2. O bloqueio por conta é decidido no servidor a partir de `login_attempts`
//     (janela móvel), e não só no `sessionStorage` do navegador, que some ao
//     trocar de aba/aparelho.

/** Mesmos números de `src/hooks/useLoginRateLimit.ts` (5 falhas / 5 min). */
export const LOGIN_LOCKOUT = { maxFailures: 5, windowSeconds: 300 } as const;

export type LoginAttemptMode = 'log' | 'check';

/** Motivo gravado quando o cliente afirma sucesso sem sessão correspondente. */
export const UNVERIFIED_SUCCESS_REASON = 'UNVERIFIED_SUCCESS';

export interface AttemptOutcome {
  success: boolean;
  failureReason: string | null;
  /** false = o sucesso alegado não pôde ser provado; a edge recusa gravar. */
  verified: boolean;
}

/**
 * Decide o `success` que vai para `login_attempts`.
 * `sessionEmail` é o e-mail do usuário do JWT apresentado (null = sem sessão).
 *
 * Sucesso sem sessão do mesmo e-mail é recusado (`verified: false`) em vez de
 * gravado como falha: assim uma chamada sem token não infla o contador de
 * bloqueio e não deixa a conta legítima travada.
 */
export function resolveAttemptSuccess(
  claimedSuccess: boolean,
  sessionEmail: string | null,
  email: string,
): AttemptOutcome {
  if (!claimedSuccess) return { success: false, failureReason: null, verified: true };
  const normalize = (value: string) => value.trim().toLowerCase();
  if (sessionEmail && normalize(sessionEmail) === normalize(email)) {
    return { success: true, failureReason: null, verified: true };
  }
  return { success: false, failureReason: UNVERIFIED_SUCCESS_REASON, verified: false };
}

export interface LockoutDecision {
  locked: boolean;
  failedAttempts: number;
  /** Segundos até a falha mais antiga da janela sair (0 quando liberado). */
  remainingSeconds: number;
}

/**
 * Decide o bloqueio a partir dos instantes das falhas recentes (ms).
 * O desbloqueio é automático: a janela é móvel e cada falha expira sozinha, de
 * modo que não existe estado de "conta travada para sempre" a limpar.
 */
export function decideLockout(failedAtMs: readonly number[], nowMs: number): LockoutDecision {
  const windowMs = LOGIN_LOCKOUT.windowSeconds * 1000;
  const inWindow = failedAtMs.filter((at) => Number.isFinite(at) && nowMs - at < windowMs);
  if (inWindow.length < LOGIN_LOCKOUT.maxFailures) {
    return { locked: false, failedAttempts: inWindow.length, remainingSeconds: 0 };
  }
  const oldest = Math.min(...inWindow);
  const remainingSeconds = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
  return { locked: true, failedAttempts: inWindow.length, remainingSeconds };
}

/** Normaliza o e-mail usado como chave do bloqueio e do log. */
export function normalizeAttemptEmail(email: string): string {
  return email.trim().toLowerCase();
}
