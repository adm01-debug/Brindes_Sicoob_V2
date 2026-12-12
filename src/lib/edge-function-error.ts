/**
 * PLA-T033: o `supabase.functions.invoke` devolve `FunctionsHttpError` com a
 * mensagem genérica "Edge Function returned a non-2xx status code". As edges do
 * orçamento escrevem no corpo uma frase pronta para o usuário ("O orçamento foi
 * modificado. Recarregue antes de aprovar.", "Link expirado, revogado ou já
 * respondido.") e ela era descartada — o cooperado via só "Erro ao registrar".
 */
export interface ErroDeFuncaoInterpretado {
  mensagem: string;
  status?: number;
}

function lerStatus(context: unknown): number | undefined {
  const status = (context as { status?: unknown } | null)?.status;
  return typeof status === "number" ? status : undefined;
}

/**
 * Extrai `{ error }` do corpo da resposta de uma Edge Function. Cai no texto
 * padrão quando não há corpo JSON legível — nunca substitui a mensagem real por
 * uma adivinhação.
 */
export async function interpretarErroDeFuncao(
  error: unknown,
  padrao: string,
): Promise<ErroDeFuncaoInterpretado> {
  const context = (error as { context?: unknown } | null)?.context;
  const status = lerStatus(context);

  const corpo = await (async (): Promise<unknown> => {
    const json = (context as { json?: () => Promise<unknown> } | null)?.json;
    if (typeof json === "function") {
      try {
        return await json.call(context);
      } catch {
        /* corpo vazio ou não-JSON */
      }
    }
    return null;
  })();

  const mensagem = (corpo as { error?: unknown } | null)?.error;
  if (typeof mensagem === "string" && mensagem.trim() !== "") {
    return { mensagem: mensagem.trim(), status };
  }

  const propria = error instanceof Error ? error.message.trim() : "";
  const texto = propria !== "" && propria !== "Edge Function returned a non-2xx status code"
    ? propria
    : padrao;
  return { mensagem: texto, status };
}