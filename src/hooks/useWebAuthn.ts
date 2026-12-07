// WebAuthn precisa de desafio de uso único e verificação da assinatura no servidor.
// O fluxo antigo comparava somente credential_id e podia declarar um user_id
// autenticado sem verificar resposta, origem, RP ID ou contador.
// Mantemos a interface até a integração segura com Supabase Auth estar pronta.
import { useCallback } from "react";

export interface Passkey {
  id: string;
  user_id: string;
  credential_id: string;
  public_key: string;
  counter: number;
  device_name: string | null;
  transports: string[] | null;
  created_at: string;
  last_used_at: string | null;
}

export interface AuthenticateResult {
  success: boolean;
  userId?: string;
}

const nenhumaPasskey = async (_userId: string): Promise<Passkey[]> => [];
const autenticacaoNegada = async (_email: string): Promise<AuthenticateResult> => ({ success: false });
const semEfeito = async (_a?: string, _b?: string) => false;

/**
 * As passkeys ainda não estão ativas: falta desafio de uso único e verificação
 * de assinatura no servidor. Até lá só entregamos a detecção real de suporte,
 * para que a UI possa esconder o recurso em vez de anunciá-lo quebrado.
 */
export function useWebAuthn() {
  const isSupported =
    typeof window !== "undefined" &&
    typeof window.PublicKeyCredential !== "undefined" &&
    typeof navigator?.credentials !== "undefined";

  const checkPlatformAuthenticator = useCallback(async () => {
    if (!isSupported) return false;
    try {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch {
      return false;
    }
  }, [isSupported]);

  return {
    isSupported,
    isLoading: false,
    passkeys: [] as Passkey[],
    checkPlatformAuthenticator,
    fetchPasskeys: nenhumaPasskey,
    registerPasskey: semEfeito,
    authenticateWithPasskey: autenticacaoNegada,
    deletePasskey: semEfeito,
    hasPasskeys: semEfeito,
  };
}
