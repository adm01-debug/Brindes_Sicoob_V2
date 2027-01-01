/**
 * DOC-14 — redefinição de senha para quem ainda não confirma a senha atual.
 *
 * O Supabase não tem "trocar senha informando a atual": a única prova é o link
 * enviado por e-mail (mesmo caminho do "esqueci minha senha", com
 * `redirectTo` para `/reset-password`). Trocar a senha de uma sessão sem essa
 * prova deixaria um notebook destravado virar dono da conta.
 */

export const REDIRECT_REDEFINICAO_SENHA = "/reset-password";

export interface ResultadoPedidoDeRedefinicao {
  ok: boolean;
  mensagem: string;
}

/** Mensagem única, exista ou não o e-mail — não confirma cadastro a estranhos. */
export const MSG_REDEFINICAO_ENVIADA =
  "Se este e-mail estiver cadastrado, enviamos um link para você criar uma senha nova.";

export function baseUrlDeRedefinicao(origem: string): string {
  const base = origem.endsWith("/") ? origem.slice(0, -1) : origem;
  return `${base}${REDIRECT_REDEFINICAO_SENHA}`;
}

/** Só pede o link quando há e-mail; a validação real é do servidor. */
export function podeSolicitarRedefinicao(email: string | null | undefined): boolean {
  return Boolean(email && email.includes("@"));
}
