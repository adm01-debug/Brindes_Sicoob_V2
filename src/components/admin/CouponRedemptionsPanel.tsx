/**
 * CouponRedemptionsPanel - historico real de uso dos cupons (ADM-18).
 *
 * Antes esta aba mostrava "Em breve": o `usage_count` do cupom era lido mas nada
 * o incrementava, entao o limite de uso nunca era atingido. Os resgates agora
 * vem de `coupon_redemptions`, gravados pela RPC `redeem_coupon`.
 */
import { useCallback, useEffect, useState } from 'react';
import { History, RefreshCw, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { formatCurrency } from '@/lib/format';

interface CouponRedemption {
  id: string;
  coupon_code: string;
  discount_amount: number;
  purchase_amount: number;
  source: string;
  redeemed_at: string;
}

const SOURCE_LABEL: Record<string, string> = {
  cart: 'Carrinho',
  quote: 'Orçamento',
  order: 'Pedido',
  manual: 'Manual',
};

/** Filtra por codigo do cupom ou pela origem traduzida. Vazio = lista inteira. */
function filtrarResgates(rows: CouponRedemption[], busca: string): CouponRedemption[] {
  const termo = busca.trim().toUpperCase();
  if (!termo) return rows;
  return rows.filter((row) => {
    const origem = SOURCE_LABEL[row.source] ?? row.source;
    return row.coupon_code.toUpperCase().includes(termo) || origem.toUpperCase().includes(termo);
  });
}

export function CouponRedemptionsPanel() {
  const [rows, setRows] = useState<CouponRedemption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busca, setBusca] = useState('');

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    const { data, error: queryError } = await supabase
      .from('coupon_redemptions')
      .select('id, coupon_code, discount_amount, purchase_amount, source, redeemed_at')
      .order('redeemed_at', { ascending: false })
      .limit(200);

    if (queryError) {
      setError(queryError.message);
      setRows([]);
    } else {
      setRows((data ?? []) as CouponRedemption[]);
    }
    setIsLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-md border border-destructive/40 bg-destructive/5 p-6 text-center space-y-3">
        <p className="text-sm text-destructive">Não foi possível carregar o histórico: {error}</p>
        <Button variant="outline" size="sm" onClick={load} className="gap-2">
          <RefreshCw className="h-4 w-4" /> Tentar novamente
        </Button>
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="rounded-md border bg-card p-12 text-center space-y-3">
        <div className="w-12 h-12 bg-muted rounded-full flex items-center justify-center mx-auto">
          <History className="h-6 w-6 text-muted-foreground" />
        </div>
        <h3 className="font-medium">Nenhum cupom utilizado ainda</h3>
        <p className="text-sm text-muted-foreground max-w-sm mx-auto">
          Cada vez que um cupom for aplicado e consumido, o resgate aparece aqui com o
          valor de desconto concedido e o total do pedido.
        </p>
      </div>
    );
  }

  const filtradas = filtrarResgates(rows, busca);

  const totalDiscount = filtradas.reduce((sum, row) => sum + Number(row.discount_amount), 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={busca}
            onChange={(event) => setBusca(event.target.value)}
            placeholder="Filtrar por cupom ou origem"
            className="h-9 pl-9"
            aria-label="Filtrar resgates por cupom ou origem"
          />
        </div>
        <p className="text-sm text-muted-foreground">
          {filtradas.length} resgate{filtradas.length === 1 ? '' : 's'} ?{' '}
          <span className="font-medium text-foreground">{formatCurrency(totalDiscount)}</span> concedidos
        </p>
        <Button variant="outline" size="sm" onClick={load} className="gap-2">
          <RefreshCw className="h-4 w-4" /> Atualizar
        </Button>
      </div>
      {filtradas.length === 0 ? (
        <div className="rounded-md border bg-card p-8 text-center text-sm text-muted-foreground">
          Nenhum resgate corresponde a "{busca.trim()}".
        </div>
      ) : (
      <div className="rounded-md border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Cupom</TableHead>
              <TableHead>Origem</TableHead>
              <TableHead className="text-right">Desconto</TableHead>
              <TableHead className="text-right">Pedido</TableHead>
              <TableHead>Quando</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtradas.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="font-mono font-bold text-primary">{row.coupon_code}</TableCell>
                <TableCell>
                  <Badge variant="secondary">{SOURCE_LABEL[row.source] ?? row.source}</Badge>
                </TableCell>
                <TableCell className="text-right">{formatCurrency(Number(row.discount_amount))}</TableCell>
                <TableCell className="text-right">{formatCurrency(Number(row.purchase_amount))}</TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {new Date(row.redeemed_at).toLocaleString('pt-BR')}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      )}
    </div>
  );
}
