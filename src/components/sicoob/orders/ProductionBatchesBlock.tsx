import { ProductionBatchCard } from '@/components/sicoob/orders/ProductionBatchCard';

interface ProductionBatchesBlockProps {
  orderId: string;
  canManage: boolean;
  items: { id: string; product_name: string | null; quantity: number }[];
}

/**
 * PLB-42: um lote de producao por item do pedido. O lote so abre quando existe
 * arte aprovada vigente para o item (a regra vive no banco).
 */
export function ProductionBatchesBlock({ orderId, canManage, items }: ProductionBatchesBlockProps) {
  if (!canManage || items.length === 0) return null;
  return (
    <div className="space-y-3">
      {items.map((item) => (
        <ProductionBatchCard
          key={item.id}
          orderId={orderId}
          itemId={item.id}
          itemNome={item.product_name ?? 'Item do pedido'}
          quantidade={item.quantity}
          podeGerenciar={canManage}
        />
      ))}
    </div>
  );
}