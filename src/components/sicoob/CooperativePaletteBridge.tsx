import { useCooperativePalette } from "@/hooks/sicoob/useCooperativePalette";

/**
 * E408: aplica a paleta do sistema de cooperativa durante toda a sessao.
 *
 * Fica montado na raiz, abaixo do AuthProvider. Sem central cadastrada nao toca
 * em nada — o portal segue com a paleta do design system (turquesa Sicoob).
 * O conteudo e nulo porque o efeito e o elemento raiz, nao a arvore.
 */
export function CooperativePaletteBridge() {
  useCooperativePalette();
  return null;
}
