/**
 * FE-062: escolha da lista ao favoritar a partir do catálogo.
 *
 * O catálogo tinha a decisão certa no hook (`useFavoriteQuickAdd` devolve
 * `picker-needed` quando o usuário tem duas ou mais listas) mas o destino era
 * resolvido com um toast que mandava decorar o Shift+clique: o favorito sempre
 * caía na lista padrão. Aqui o `QuickListPicker` — que existia sem importador —
 * passa a aparecer, com as listas em que o produto já está marcadas.
 */
import { QuickListPicker } from "@/components/favorites/QuickListPicker";
import { useFavoriteQuickAdd } from "@/hooks/useFavoriteQuickAdd";
import type { Product } from "@/types/product-catalog";

interface Props {
  product: Product | null;
  onClose: () => void;
}

export function FavoritePickerFlow({ product, onClose }: Props) {
  const { lists, membership, addToList, createAndAdd } = useFavoriteQuickAdd();
  if (!product) return null;
  return (
    <QuickListPicker
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      lists={lists}
      existingListIds={membership.get(product.id) ?? new Set<string>()}
      onPick={(listId) => {
        void addToList(listId, product);
        onClose();
      }}
      onCreateAndPick={(name) => createAndAdd(name, product)}
      productName={product.name}
    >
      <span aria-hidden className="sr-only" />
    </QuickListPicker>
  );
}