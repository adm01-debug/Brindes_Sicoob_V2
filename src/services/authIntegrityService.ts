import { supabase } from "@/integrations/supabase/client";
import { createClientLogger } from "@/lib/telemetry/structuredLogger";

const log = createClientLogger("auth-integrity");

/** Limites espelhados na edge `auth-integrity-check` (index.ts). */
export const AUTH_INTEGRITY_MAX_EMAILS = 20;
export const AUTH_INTEGRITY_MAX_EMAIL_LENGTH = 254;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface AuthIntegrityVerdict {
  isValid: boolean;
  /** "Inexistente" | "Órfão (sem identidades)" — ausente quando válido. */
  reason?: string;
}

export type AuthIntegrityResult = Record<string, AuthIntegrityVerdict>;

/** Erro de validação local: não chega a chamar a edge. */
export class AuthIntegrityInputError extends Error {}

/** trim + lowercase + dedupe, descartando linhas vazias. */
export function normalizeEmails(emails: string[]): string[] {
  const vistos = new Set<string>();
  for (const bruto of emails) {
    const email = bruto.trim().toLowerCase();
    if (email) vistos.add(email);
  }
  return [...vistos];
}

/** Divide o texto do textarea (um e-mail por linha; aceita vírgula e ponto e vírgula). */
export function parseEmailLines(texto: string): string[] {
  return normalizeEmails(texto.split(/[\n,;]+/));
}

function validar(emails: string[]): void {
  if (emails.length === 0) throw new AuthIntegrityInputError("Informe ao menos um e-mail.");
  if (emails.length > AUTH_INTEGRITY_MAX_EMAILS) {
    throw new AuthIntegrityInputError(`Informe no máximo ${AUTH_INTEGRITY_MAX_EMAILS} e-mails por verificação.`);
  }
  const invalido = emails.find((e) => e.length > AUTH_INTEGRITY_MAX_EMAIL_LENGTH || !EMAIL_RE.test(e));
  if (invalido) throw new AuthIntegrityInputError(`E-mail inválido: ${invalido.slice(0, 60)}`);
}

async function mensagemDoErro(error: unknown): Promise<string> {
  const ctx = (error as { context?: unknown } | null)?.context;
  if (ctx && typeof (ctx as Response).json === "function") {
    const status = (ctx as Response).status;
    if (status === 401 || status === 403) {
      return "Acesso negado: o diagnóstico exige papel dev com MFA (aal2) ativo na sessão.";
    }
    try {
      const corpo = (await (ctx as Response).clone().json()) as { error?: unknown };
      if (typeof corpo?.error === "string") return corpo.error;
    } catch {
      /* corpo não era JSON: cai na mensagem genérica */
    }
  }
  return "Falha no diagnóstico de autenticação";
}

/**
 * Diagnóstico de integridade de login (auth.users x auth.identities) para contas de teste.
 * A autorização (dev + aal2) é decidida pela edge `auth-integrity-check`; o front só repassa o JWT.
 */
export async function checkAuthIntegrity(emails: string[]): Promise<AuthIntegrityResult> {
  const normalizados = normalizeEmails(emails);
  validar(normalizados);
  log.info("started", { emails_count: normalizados.length });

  const { data, error } = await supabase.functions.invoke("auth-integrity-check", {
    body: { emails: normalizados },
  });
  if (error) {
    const mensagem = await mensagemDoErro(error);
    log.error("failed", { err: mensagem });
    throw new Error(mensagem);
  }
  const resposta = (data ?? null) as (AuthIntegrityResult & { error?: unknown }) | null;
  if (!resposta || typeof resposta !== "object" || typeof resposta.error === "string") {
    const mensagem = typeof resposta?.error === "string" ? resposta.error : "Falha no diagnóstico de autenticação";
    log.error("failed", { err: mensagem });
    throw new Error(mensagem);
  }
  log.info("finished", { results_count: Object.keys(resposta).length });
  return resposta;
}
