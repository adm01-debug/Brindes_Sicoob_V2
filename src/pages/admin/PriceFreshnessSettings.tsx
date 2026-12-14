/**
 * Admin: Validade de Preços
 *
 * Lista todos os overrides (produtos com janela custom 30/60/90 dias)
 * salvos em `public.product_price_freshness_overrides`. Permite restaurar
 * o padrão (60d) por produto.
 *
 * Rota: /admin/validade-precos (admin-only — protegida por AdminRoute).
 */
import { useMemo, useState } from 'react';
import { Trash2, Loader2, Filter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PageSEO } from '@/components/seo/PageSEO';
import {
  useAllFreshnessOverrides,
  useDeleteFreshnessOverride,
  ALLOWED_FRESHNESS_THRESHOLDS,
} from '@/hooks/useProductFreshnessOverride';
import { formatPriceDateLong } from '@/utils/price-freshness';

import { createClientLogger } from '@/lib/telemetry/structuredLogger';

type FilterValue = 'all' | '30' | '60' | '90';
type Override = NonNullable<ReturnType<typeof useAllFreshnessOverrides>['data']>[number];

function OverridesFilter({
  value,
  onChange,
  counts,
}: {
  value: FilterValue;
  onChange: (v: FilterValue) => void;
  counts: Record<string, number>;
}) {
  return (
    <div className="flex items-center gap-2">
      <Filter className="h-4 w-4 text-muted-foreground" />
      <Select value={value} onValueChange={(v) => onChange(v as FilterValue)}>
        <SelectTrigger className="h-8 w-[140px] text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todos</SelectItem>
          {ALLOWED_FRESHNESS_THRESHOLDS.map((d) => (
            <SelectItem key={d} value={String(d)}>
              {d} dias ({counts[String(d)] ?? 0})
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function OverridesTable({
  rows,
  removing,
  onRemove,
}: {
  rows: Override[];
  removing: boolean;
  onRemove: (productId: string) => void;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Produto (ID)</TableHead>
          <TableHead className="w-32">Validade</TableHead>
          <TableHead className="w-48">Atualizado em</TableHead>
          <TableHead className="w-28 text-right">Ações</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((o) => (
          <TableRow key={o.id}>
            <TableCell className="font-mono text-xs">{o.product_id}</TableCell>
            <TableCell>
              <Badge variant="secondary">{o.threshold_days} dias</Badge>
            </TableCell>
            <TableCell className="text-xs text-muted-foreground">
              {formatPriceDateLong(new Date(o.updated_at))}
            </TableCell>
            <TableCell className="text-right">
              <Button
                size="sm"
                variant="ghost"
                className="h-7 text-xs text-muted-foreground hover:text-destructive"
                disabled={removing}
                onClick={() => onRemove(o.product_id)}
              >
                <Trash2 className="mr-1 h-3 w-3" />
                Restaurar
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function OverridesBody({
  isLoading,
  isError,
  onRetry,
  rows,
  removing,
  onRemove,
}: {
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  rows: Override[];
  removing: boolean;
  onRemove: (productId: string) => void;
}) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Carregando…
      </div>
    );
  }
  if (isError) {
    return (
      <div role="alert" className="py-12 text-center text-sm text-destructive">
        Não foi possível carregar os produtos com validade customizada.
        <div className="mt-3">
          <Button variant="outline" size="sm" onClick={onRetry}>
            Tentar novamente
          </Button>
        </div>
      </div>
    );
  }
  if (rows.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-muted-foreground">
        Nenhum produto com validade customizada.
        <br />
        Configure pela página do produto, no botão <strong>“Validade”</strong> ao lado do preço.
      </div>
    );
  }
  return <OverridesTable rows={rows} removing={removing} onRemove={onRemove} />;
}

function useOverrideCounts(overrides: Override[] | undefined) {
  return useMemo(() => {
    const base: Record<string, number> = { 30: 0, 60: 0, 90: 0 };
    overrides?.forEach((o) => {
      base[String(o.threshold_days)] = (base[String(o.threshold_days)] ?? 0) + 1;
    });
    return base;
  }, [overrides]);
}

export default function PriceFreshnessSettings() {
  const log = createClientLogger('admin.pricefreshnesssettings');
  log.debug('admin.pricefreshnesssettings.view');
  const { data: overrides, isLoading, isError, refetch } = useAllFreshnessOverrides();
  const remove = useDeleteFreshnessOverride();
  const [filter, setFilter] = useState<FilterValue>('all');
  const filtered = useMemo(
    () =>
      !overrides
        ? []
        : filter === 'all'
          ? overrides
          : overrides.filter((o) => String(o.threshold_days) === filter),
    [overrides, filter],
  );
  const counts = useOverrideCounts(overrides);

  return (
    <div className="container mx-auto max-w-5xl p-6">
      <PageSEO
        title="Validade de Preços | Admin"
        description="Configure a janela de validade do alerta de preço por produto (30, 60 ou 90 dias)."
      />
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold text-foreground">Validade de Preços</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Produtos com janela de validade customizada. Sem override, o padrão do sistema é{' '}
          <strong>60 dias</strong>.
        </p>
      </div>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0">
          <CardTitle className="text-base">Overrides ativos ({overrides?.length ?? 0})</CardTitle>
          <OverridesFilter value={filter} onChange={setFilter} counts={counts} />
        </CardHeader>
        <CardContent>
          <OverridesBody
            isLoading={isLoading}
            isError={isError}
            onRetry={() => void refetch()}
            rows={filtered}
            removing={remove.isPending}
            onRemove={(id) => remove.mutate(id)}
          />
        </CardContent>
      </Card>
    </div>
  );
}
