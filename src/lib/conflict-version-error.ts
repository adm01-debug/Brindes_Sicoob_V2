/**
 * PLA-T033: as RPCs atômicas (`request_discount_approval_atomic`,
 * `respond_discount_approval_atomic`, `quote_approval_with_pdf` e as de pedido)
 * recusam com ERRCODE `40001` e uma frase pronta para o usuário — "O orçamento
 * foi modificado. Recarregue antes de aprovar.". O toast genérico escondia o
 * motivo e o cooperado tentava de novo sobre a versão velha.
 */
const CODIGO_CONFLITO = "40001";

export const MENSAGEM_CONFLITO_PADRAO =
  "O registro mudou desde que a tela foi aberta. Recarregue antes de continuar.";

/** Devolve a mensagem de conflito de versão, ou `null` quando o erro é outro. */
export function mensagemDeConflitoDeVersao(err: unknown): string | null {
  const payload = err as { code?: unknown; message?: unknown } | null;
  if (payload?.code !== CODIGO_CONFLITO) return null;
  const mensagem = typeof payload.message === "string" ? payload.message.trim() : "";
  return mensagem !== "" ? mensagem : MENSAGEM_CONFLITO_PADRAO;
}

export function ehConflitoDeVersao(err: unknown): boolean {
  return (err as { code?: unknown } | null)?.code === CODIGO_CONFLITO;
}