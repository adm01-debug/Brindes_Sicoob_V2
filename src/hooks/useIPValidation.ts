import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { fetchVisitorInfo } from '@/lib/visitorInfo';

interface IPValidationResult {
  isAllowed: boolean;
  currentIP: string | null;
  hasRestrictions: boolean;
  error?: string;
  reason?: string;
  details?: Record<string, unknown>;
}

interface AccessValidationResponse {
  allowed: boolean;
  reason: string;
  details?: Record<string, unknown>;
}

function valueOr<T>(value: T | null | undefined | false | "" | 0, fallback: T): T {
  return value ? value as T : fallback;
}

function accessDenialMessage(result: AccessValidationResponse, currentIP: string | null): string {
  const details = valueOr(result.details, {});
  if (result.reason === 'ip_not_whitelisted') {
    return `Seu IP (${valueOr(currentIP, 'desconhecido')}) não está autorizado para acessar o sistema.`;
  }
  if (result.reason === 'city_not_whitelisted') {
    return `Acesso negado: sua localização (${valueOr(details.detected_city, 'desconhecida')}) não está autorizada.`;
  }
  if (result.reason === 'too_many_attempts') {
    return `IP bloqueado temporariamente por excesso de tentativas. Tente novamente em ${valueOr(details.lockout_minutes, 15)} minutos.`;
  }
  return 'Acesso negado';
}

function accessValidationResult(data: unknown, knownIP: string | null): IPValidationResult {
  if (!data) return { isAllowed: true, currentIP: knownIP, hasRestrictions: false };
  const result = data as AccessValidationResponse;
  if (result.allowed) {
    return {
      isAllowed: true,
      currentIP: knownIP,
      hasRestrictions: result.reason !== 'no_settings',
    };
  }
  // O IP que o servidor usou na decisão vale mais que o obtido pelo cliente.
  const detectedIP = result.details?.detected_ip;
  const currentIP = typeof detectedIP === 'string' && detectedIP ? detectedIP : knownIP;
  return {
    isAllowed: false,
    currentIP,
    hasRestrictions: true,
    error: accessDenialMessage(result, currentIP),
    reason: result.reason,
    details: result.details,
  };
}

export function useIPValidation() {
  const [isValidating, setIsValidating] = useState(false);

  // Buscar IP atual do usuário
  const fetchCurrentIP = useCallback(async (): Promise<string | null> => {
    // IP resolvido no servidor (edge get-visitor-info): a CSP bloqueava o ipify.
    const visitor = await fetchVisitorInfo();
    return visitor?.ip ?? null;
  }, []);

  // Validar IP para um usuário específico (por email) - pré-login
  const validateIPForUser = useCallback(async (_email: string): Promise<IPValidationResult> => {
    try {
      const currentIP = await fetchCurrentIP();
      return {
        isAllowed: true, // Validação completa acontece após login via edge function
        currentIP,
        hasRestrictions: false
      };
    } catch (error: unknown) {
      return {
        isAllowed: false,
        currentIP: null,
        hasRestrictions: false,
        error: error instanceof Error ? error.message : 'Erro desconhecido'
      };
    }
  }, [fetchCurrentIP]);

  // Validar IP e cidade para usuário autenticado via edge function
  const validateIPForAuthenticatedUser = useCallback(async (_userId: string): Promise<IPValidationResult> => {
    setIsValidating(true);
    
    try {
      // O IP exibido é só informativo. A decisão é do servidor: validate-access
      // lê o IP do cabeçalho do proxy e o cliente não o declara mais, então não
      // conseguir descobrir o IP aqui não pode mais liberar o login.
      const currentIP = await fetchCurrentIP();

      // Chamar edge function validate-access
      const { data, error } = await supabase.functions.invoke('validate-access', {
        body: {
          userAgent: navigator.userAgent,
        },
      });

      if (error) {
        console.error('Error calling validate-access:', error);
        // A regra mora no servidor: quando a validação não responde, o acesso
        // fica bloqueado (fail-closed) em vez de liberar sem checar o IP.
        return {
          isAllowed: false,
          currentIP,
          hasRestrictions: true,
          error: error.message
        };
      }

      return accessValidationResult(data, currentIP);
    } catch (error: unknown) {
      console.error('Error in IP validation:', error);
      // Fail-closed: sem resposta do servidor não há como confirmar o IP.
      return {
        isAllowed: false,
        currentIP: null,
        hasRestrictions: true,
        error: error instanceof Error ? error.message : 'Erro desconhecido'
      };
    } finally {
      setIsValidating(false);
    }
  }, [fetchCurrentIP]);

  // Registrar tentativa de login
  const logLoginAttempt = useCallback(async (
    email: string,
    userId: string | null,
    success: boolean,
    failureReason?: string
  ): Promise<void> => {
    try {
      // O IP e o resultado são decididos pela edge (EXT-AUD10-07), nunca pelo navegador.
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;

      await supabase.functions.invoke('log-login-attempt', {
        body: {
          email,
          user_id: userId,
          success,
          failure_reason: failureReason || null,
          user_agent: navigator.userAgent,
        },
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
    } catch (error) {
      console.error('Error logging login attempt:', error);
    }
  }, []);

  return {
    isValidating,
    fetchCurrentIP,
    validateIPForUser,
    validateIPForAuthenticatedUser,
    logLoginAttempt
  };
}
