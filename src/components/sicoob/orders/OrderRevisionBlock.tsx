import { useQuery } from '@tanstack/react-query';
import { orderDistributionService } from '@/services/sicoob/orderDistributionService';
import { OrderRevisionCard, type ItemRevisavel } from '@/components/sicoob/orders/OrderRevisionCard';

interface OrderRevisionBlockProps {
  orderId: string;
  orderStatus: string;
  canManage: boolean;
  items: { id: string; product_name: string | null; quantity: number }[];
}

export function OrderRevisionBlock({ orderId, orderStatus, canManage, items }: OrderRevisionBlockProps) {
  const ids = items.map((item) => item.id);
  const destinos = useQuery({
    queryKey: ['sicoob-order-destinations', orderId, ids.join(',')],
    enabled: canManage && ids.length > 0,
    queryFn: () => orderDistributionService.listDestinations(ids),
  });

  const revisaveis: ItemRevisavel[] = items.map((item) => ({
    id: item.id,
    nome: item.product_name ?? 'Item do pedido',
    quantidade: item.quantity,
    destinos: (destinos.data ?? [])
      .filter((destino) => destino.order_item_id === item.id)
      .map((destino) => ({ id: destino.id, nome: destino.destination_name, quantidade: destino.quantity })),
  }));

  return (
    <OrderRevisionCard orderId={orderId} orderStatus={orderStatus} canManage={canManage} itens={revisaveis} />
  );
}