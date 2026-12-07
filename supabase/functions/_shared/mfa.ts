// supabase/functions/_shared/mfa.ts
// --------------------------------------------------------------
// EXT-AUD10-03 — segundo fator nas edges privilegiadas.
//
// Antes deste modulo, o MFA existia so na interface: nenhuma edge nem policy
// exigia `aal2`. Um token de senha vazado criava admin (manage-users) ou trocava
// a service_role (secrets-manager) sem nenhum fator.
//
// Regra aplicada (padrao do Supabase, sem quebrar operacao de quem ainda nao
// cadastrou fator):
//   1. Usuario COM fator verificado -> a sessao precisa estar em `aal2`; token em
//      `aal1` e recusado.
//   2. Usuario SEM fator verificado -> libera, sinalizando `forced: false` para a
//      edge avisar da pendencia de cadastro.
//   3. Falha na leitura -> recusa (`lookup_failed`), no mesmo espirito de
//      `_shared/authorize.ts`, onde erro de RPC nunca vira sucesso.
//
// O nivel vem do claim `aal` do proprio JWT, que o GoTrue assina; o token ja foi
// validado por `auth.getUser()` antes desta checagem. `getAuthenticatorAssuranceLevel`
// nao serve aqui: a versao resolvida pelo Deno nao recebe o token e leria a sessao
// do client (que e stateless).

/** O pedaco do client que a checagem realmente usa. */
type AalClient = {
  auth: {
    mfa: {
      listFactors: () => Promise<{
        data: { all?: Array<{ status?: string }> } | null;
        error: unknown;
      }>;
    };
  };
};

export type MfaCheck =
  | { ok: true; forced: boolean }
  | { ok: false; reason: "aal2_required" | "lookup_failed" };

/** Payload do JWT, apenas para ler `aal`. Nao serve para autorizar sozinho. */
export function jwtPayload(token: string): Record<string, unknown> | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    return JSON.parse(atob(padded)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Le o nivel de garantia do token. Nao confia em nada vindo do corpo do request. */
export async function checkAal2(
  // Tipado pelo que a funcao usa (`auth.mfa.listFactors`), nao pelo
  // `SupabaseClient` nominal: este modulo nao importa `supabase-js` justamente
  // para nao entrar na catraca de versao do `_shared` e para aceitar client de
  // qualquer versao do pacote que a edge chamadora use.
  client: AalClient,
  token: string,
): Promise<MfaCheck> {
  const payload = jwtPayload(token);
  const aal = typeof payload?.aal === "string" ? payload.aal : "aal1";

  const { data, error } = await client.auth.mfa.listFactors();
  if (error) return { ok: false, reason: "lookup_failed" };

  const factors = (data?.all ?? []) as Array<{ status?: string }>;
  const hasVerifiedFactor = factors.some((f) => f.status === "verified");

  if (!hasVerifiedFactor) return { ok: true, forced: false };
  if (aal !== "aal2") return { ok: false, reason: "aal2_required" };
  return { ok: true, forced: true };
}

/** Extrai o token do header Authorization ja validado como "Bearer ...". */
export function bearerToken(authHeader: string | null): string | null {
  if (!authHeader) return null;
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  return match ? match[1].trim() : null;
}