/**
 * ADM-51: as edge functions de IA respondem 402 (sem créditos) e 429
 * (rate limit). O `supabase-js` embrulha isso num erro genérico
 * ("non-2xx"), então sem tradução o usuário vê só "erro" e tenta de novo
 * sem entender a causa.
 */
export type AiErrorCode = "no-credits" | "rate-limited" | "not-configured" | null;

export interface AiErrorCopy {
  /** Rótulo curto para o título do toast. */
  title: string;
  /** Frase acionável exibida ao usuário. */
  description: string;
  /** `true` quando repetir a ação imediatamente é inútil. */
  blocksRetry: boolean;
}

interface FuncaoInvokeError {
  message?: string;
  status?: number;
  context?: unknown;
}

/**
 * O `FunctionsHttpError` traz a mensagem genérica "Edge Function returned a
 * non-2xx status code" e o `Response` real em `context` — é lá que está o 402/429.
 */
function statusFromContext(context: unknown): number | undefined {
  if (!context || typeof context !== "object") return undefined;
  const status = (context as { status?: unknown }).status;
  return typeof status === "number" ? status : undefined;
}

function normalize(error: unknown): FuncaoInvokeError {
  if (error instanceof Error) {
    const ctx = (error as Error & { context?: unknown }).context;
    return { message: error.message, status: statusFromContext(ctx) };
  }
  if (error && typeof error === "object") {
    const obj = error as FuncaoInvokeError;
    return { message: obj.message, status: obj.status ?? statusFromContext(obj.context) };
  }
  return { message: typeof error === "string" ? error : undefined };
}

/** Códigos de erro que a própria função pode devolver no corpo. */
function codeFromMessage(message: string | undefined): AiErrorCode {
  if (!message) return null;
  if (/\b402\b|insufficient_credits|sem créditos|credits_exhausted/i.test(message)) return "no-credits";
  if (/\b429\b|rate_limit|too many requests|limite de ia/i.test(message)) return "rate-limited";
  if (/missing.*api.*key|not configured|não configurad/i.test(message)) return "not-configured";
  return null;
}

export function detectAiErrorCode(error: unknown): AiErrorCode {
  const { message, status } = normalize(error);
  if (status === 402) return "no-credits";
  if (status === 429) return "rate-limited";
  return codeFromMessage(message);
}

/**
 * Traduz o erro de uma chamada de IA. Devolve `null` quando não é um erro
 * de quota/limite — nesses casos o chamador deve tratar como erro comum.
 */
export function describeAiError(error: unknown): AiErrorCopy | null {
  switch (detectAiErrorCode(error)) {
    case "no-credits":
      return {
        title: "Sem créditos de IA",
        description: "Os créditos do workspace acabaram. Fale com o administrador para recarregar antes de tentar de novo.",
        blocksRetry: true,
      };
    case "rate-limited":
      return {
        title: "Limite de IA atingido",
        description: "Muitas gerações em pouco tempo. Aguarde um minuto e tente novamente.",
        blocksRetry: true,
      };
    case "not-configured":
      return {
        title: "IA não configurada",
        description: "A chave da IA não está configurada neste ambiente. Peça ao administrador para ativar em Admin → IA.",
        blocksRetry: true,
      };
    default:
      return null;
  }
}

/** Mensagem final para o usuário: tradução quando existir, senão a original. */
export function aiErrorMessage(error: unknown, fallback: string): string {
  const copy = describeAiError(error);
  if (copy) return `${copy.title}: ${copy.description}`;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
