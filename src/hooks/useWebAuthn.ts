// PLC-48 / DOC-13 / FE-161 / ADM-20: passkeys reais.
//
// Antes este hook devolvia valores fixos (lista vazia, registro "sem efeito"),
// enquanto a UI anunciava login biometrico. Agora ele fala com a edge
// `webauthn`, que emite o desafio de uso unico e verifica a assinatura no
// servidor. O navegador so assina o que recebe; nada aqui decide autenticacao.
import { useCallback, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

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

interface OpcoesRegistro {
  challenge: string;
  rp: { id: string; name: string };
  user: { id: string; name: string; displayName: string };
  pubKeyCredParams: PublicKeyCredentialParameters[];
  timeout?: number;
  attestation?: AttestationConveyancePreference;
  excludeCredentials?: PublicKeyCredentialDescriptor[];
  authenticatorSelection?: AuthenticatorSelectionCriteria;
}

interface OpcoesLogin {
  challenge: string;
  rpId: string;
  timeout?: number;
  allowCredentials?: PublicKeyCredentialDescriptor[];
  userVerification?: UserVerificationRequirement;
}

/**
 * `user_passkeys` e `webauthn_challenges` sao novas: `types.ts` e um snapshot
 * gerado e ainda nao as inclui. O cast local evita regenerar 13k linhas.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const tabela = (nome: 'user_passkeys') => (supabase as unknown as { from: (t: string) => any }).from(nome);

function paraBase64Url(valor: ArrayBuffer): string {
  const bytes = new Uint8Array(valor);
  let binario = '';
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function deBase64Url(texto: string): Uint8Array {
  const normalizado = texto.replace(/-/g, '+').replace(/_/g, '/');
  const preenchido = normalizado.padEnd(Math.ceil(normalizado.length / 4) * 4, '=');
  const binario = atob(preenchido);
  return Uint8Array.from(binario, (c) => c.charCodeAt(0));
}

function mensagemDeErro(erro: unknown, padrao: string): string {
  const nome = (erro as { name?: string })?.name;
  if (nome === 'NotAllowedError') return 'Operacao cancelada ou tempo esgotado';
  if (nome === 'InvalidStateError') return 'Este dispositivo ja esta cadastrado';
  if (nome === 'SecurityError') return 'Dominio nao autorizado para passkey';
  const detalhe = (erro as { message?: string })?.message;
  return detalhe || padrao;
}

/** Chama a edge e normaliza o erro (functions.invoke devolve em `error`). */
async function chamarEdge<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('webauthn', { body });
  if (error) throw error;
  if (!data) throw new Error('Resposta vazia do servidor');
  if ((data as { error?: string }).error) throw new Error((data as { error: string }).error);
  return data as T;
}

function serializarCredencial(resposta: PublicKeyCredential, extra?: Record<string, unknown>) {
  return {
    id: resposta.id,
    rawId: paraBase64Url(resposta.rawId),
    type: resposta.type,
    clientExtensionResults: resposta.getClientExtensionResults(),
    response: extra,
  };
}

function nomeDoDispositivo(): string {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua)) return 'Dispositivo iOS';
  if (/Android/.test(ua)) return 'Dispositivo Android';
  if (/Macintosh/.test(ua)) return 'Mac';
  if (/Windows/.test(ua)) return 'Windows (Windows Hello)';
  return 'Este dispositivo';
}

/**
 * Passkeys do usuario logado. Toda decisao de seguranca (desafio, origem, RP ID,
 * contador) fica na edge `webauthn`; aqui so orquestramos o navegador e a UI.
 */
export function useWebAuthn() {
  const [passkeys, setPasskeys] = useState<Passkey[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const isSupported =
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof navigator?.credentials !== 'undefined';

  const checkPlatformAuthenticator = useCallback(async () => {
    if (!isSupported) return false;
    try {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch {
      return false;
    }
  }, [isSupported]);

  const fetchPasskeys = useCallback(async (userId: string) => {
    const { data, error } = await tabela('user_passkeys')
      .select(
        'id, user_id, credential_id, public_key, counter, device_name, transports, created_at, last_used_at',
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      toast({
        title: 'Nao foi possivel carregar as passkeys',
        description: error.message,
        variant: 'destructive',
      });
      setPasskeys([]);
      return;
    }
    setPasskeys((data ?? []) as Passkey[]);
  }, []);

  const registerPasskey = useCallback(
    async (userId: string, email: string) => {
      if (!isSupported) return false;
      setIsLoading(true);
      try {
        const opcoes = await chamarEdge<OpcoesRegistro>({ action: 'registration-options' });
        const resposta = (await navigator.credentials.create({
          publicKey: {
            ...opcoes,
            challenge: deBase64Url(opcoes.challenge),
            user: { ...opcoes.user, id: deBase64Url(opcoes.user.id) },
          } as PublicKeyCredentialCreationOptions,
        })) as PublicKeyCredential | null;
        if (!resposta) throw new Error('Registro cancelado');

        const atestacao = resposta.response as AuthenticatorAttestationResponse;
        await chamarEdge<{ verified: boolean }>({
          action: 'verify-registration',
          deviceName: nomeDoDispositivo(),
          credential: serializarCredencial(resposta, {
            clientDataJSON: paraBase64Url(atestacao.clientDataJSON),
            attestationObject: paraBase64Url(atestacao.attestationObject),
            transports: atestacao.getTransports?.() ?? [],
          }),
        });

        toast({
          title: 'Passkey adicionada',
          description: `${email} pode entrar com biometria`,
        });
        await fetchPasskeys(userId);
        return true;
      } catch (erro) {
        toast({
          title: 'Nao foi possivel adicionar a passkey',
          description: mensagemDeErro(erro, 'Falha no registro'),
          variant: 'destructive',
        });
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [fetchPasskeys, isSupported],
  );

  const deletePasskey = useCallback(async (passkeyId: string) => {
    setIsLoading(true);
    try {
      const { error } = await tabela('user_passkeys').delete().eq('id', passkeyId);
      if (error) throw error;
      setPasskeys((atual) => atual.filter((p) => p.id !== passkeyId));
      toast({ title: 'Passkey removida' });
      return true;
    } catch (erro) {
      toast({
        title: 'Nao foi possivel remover a passkey',
        description: (erro as Error)?.message,
        variant: 'destructive',
      });
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const authenticateWithPasskey = useCallback(
    async (email: string): Promise<AuthenticateResult> => {
      if (!isSupported) return { success: false };
      setIsLoading(true);
      try {
        const opcoes = await chamarEdge<OpcoesLogin>({
          action: 'authentication-options',
          email,
        });
        const resposta = (await navigator.credentials.get({
          publicKey: {
            ...opcoes,
            challenge: deBase64Url(opcoes.challenge),
          } as PublicKeyCredentialRequestOptions,
        })) as PublicKeyCredential | null;
        if (!resposta) throw new Error('Login cancelado');

        const assercao = resposta.response as AuthenticatorAssertionResponse;
        await chamarEdge<{ verified: boolean }>({
          action: 'verify-authentication',
          credential: serializarCredencial(resposta, {
            clientDataJSON: paraBase64Url(assercao.clientDataJSON),
            authenticatorData: paraBase64Url(assercao.authenticatorData),
            signature: paraBase64Url(assercao.signature),
            userHandle: assercao.userHandle ? paraBase64Url(assercao.userHandle) : undefined,
          }),
        });
        return { success: true };
      } catch (erro) {
        toast({
          title: 'Nao foi possivel entrar com biometria',
          description: mensagemDeErro(erro, 'Falha na autenticacao'),
          variant: 'destructive',
        });
        return { success: false };
      } finally {
        setIsLoading(false);
      }
    },
    [isSupported],
  );

  const hasPasskeys = useCallback(async (userId: string) => {
    const { count } = await tabela('user_passkeys')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId);
    return (count ?? 0) > 0;
  }, []);

  return {
    isSupported,
    isLoading,
    passkeys,
    checkPlatformAuthenticator,
    fetchPasskeys,
    registerPasskey,
    authenticateWithPasskey,
    deletePasskey,
    hasPasskeys,
  };
}
