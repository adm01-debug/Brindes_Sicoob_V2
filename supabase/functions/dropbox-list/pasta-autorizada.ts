/**
 * Prende a navegação à pasta liberada no servidor (`DROPBOX_ROOT_PATH`).
 * Devolve o caminho a consultar, ou `null` quando o pedido sai da pasta.
 */
export function resolverPasta(raiz: string, pedido: string): string | null {
  const base = raiz.trim().replace(/\/+$/, "");
  if (!base.startsWith("/")) return null;

  const alvo = pedido.trim().replace(/\/+$/, "");
  if (alvo === "") return base;
  if (!alvo.startsWith("/") || alvo.split("/").some((parte) => parte === "." || parte === "..")) return null;

  // O Dropbox não diferencia maiúsculas, e a tela navega por `path_lower`.
  const baseNormal = base.toLowerCase();
  const alvoNormal = alvo.toLowerCase();
  if (alvoNormal === baseNormal || alvoNormal.startsWith(`${baseNormal}/`)) return alvo;
  // "Voltar" acima da raiz para na raiz.
  if (baseNormal.startsWith(`${alvoNormal}/`)) return base;
  return null;
}
