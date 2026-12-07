import { Link } from 'react-router-dom';
import { PackagePlus, ShoppingCart } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { useProductRecommendations } from '@/hooks/useProductRecommendations';
import { formatCurrency } from '@/lib/format';
import { getCdnUrl } from '@/utils/image-utils';

interface FrequentlyBoughtTogetherCardProps {
  productId: string;
  productSku: string | null;
  className?: string;
}

/** Produtos que aparecem nos mesmos pedidos deste SKU — venda cruzada com dado real. */
export function FrequentlyBoughtTogetherCard({ productId, productSku, className }: FrequentlyBoughtTogetherCardProps) {
  const { frequentlyBoughtTogether } = useProductRecommendations(productId, productSku ?? undefined);
  const items = frequentlyBoughtTogether.data ?? [];

  if (frequentlyBoughtTogether.isLoading) return <Skeleton className={className} />;
  if (!items.length) return null;

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <PackagePlus className="h-5 w-5 text-sicoob-green" /> Comprados juntos
        </CardTitle>
        <CardDescription>Produtos que costumam sair no mesmo pedido que este.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <li key={item.productSku || item.productId}>
              <Link
                to={`/produto/${item.productId}`}
                className="flex items-center gap-3 rounded-lg border p-2 transition-colors hover:bg-secondary/50"
              >
                <img
                  src={getCdnUrl(item.productImage ?? '')}
                  alt={item.productName}
                  className="h-12 w-12 shrink-0 rounded object-contain"
                  loading="lazy"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{item.productName}</p>
                  <p className="text-xs text-muted-foreground">{formatCurrency(item.price)}</p>
                </div>
                <Badge variant="secondary" className="shrink-0 gap-1">
                  <ShoppingCart className="h-3 w-3" /> {item.timesOrderedTogether}×
                </Badge>
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

export default FrequentlyBoughtTogetherCard;