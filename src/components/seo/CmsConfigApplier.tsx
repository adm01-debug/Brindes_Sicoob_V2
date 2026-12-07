/**
 * CmsConfigApplier — monta a configuração do CMS no app.
 *
 * ADM-26: existe para que `seo_global` e `visual_identity` não fiquem só no
 * banco. Sem render, a leitura nunca acontece. Basta um no topo da árvore.
 */
import { useCmsConfig } from "@/hooks/useCmsConfig";

export function CmsConfigApplier(): null {
  useCmsConfig();
  return null;
}