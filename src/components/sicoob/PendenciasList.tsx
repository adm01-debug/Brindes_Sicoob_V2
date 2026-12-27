import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/contexts/AuthContext';
import { loadGestorPendencias, type GestorPendencias } from '@/services/sicoob/pendenciasService';

interface PendenciaRow {
  key: string;
  label: string;
  to: string;
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

export function buildPendenciaRows(data: GestorPendencias): PendenciaRow[] {
  const rows: PendenciaRow[] = [];
  if (data.approvals > 0) {
    rows.push({
      key: 'approvals',
      label: plural(data.approvals, 'pedido aguardando aprovação', 'pedidos aguardando aprovação'),
      to: '/gestor/aprovacoes',
    });
  }
  if (data.limitRequests > 0) {
    rows.push({
      key: 'limits',
      label: plural(
        data.limitRequests,
        'aumento de verba a decidir',
        'aumentos de verba a decidir',
      ),
      to: '/gestor/aprovacoes',
    });
  }
  if (data.artworks > 0) {
    rows.push({
      key: 'artworks',
      label: plural(data.artworks, 'arte a decidir', 'artes a decidir'),
      to: '/gestor/marketing/artes',
    });
  }
  for (const incident of data.incidents) {
    rows.push({
      key: incident.id,
      label: `Ocorrência ${incident.protocol ?? 'em aberto'} (aba Ocorrências do pedido)`,
      to: `/sicoob/pedidos/${incident.order_id}`,
    });
  }
  return rows;
}

function PendenciasContent({ data }: { data: GestorPendencias }) {
  const rows = buildPendenciaRows(data);
  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">Nada esperando a sua ação.</p>;
  }
  const hidden = data.incidentsTotal - data.incidents.length;
  return (
    <ul className="divide-y">
      {rows.map((row) => (
        <li key={row.key}>
          <Link
            to={row.to}
            className="flex items-center justify-between gap-3 py-3 text-sm font-medium hover:text-sicoob-green"
          >
            {row.label}
            <ArrowRight className="h-4 w-4 shrink-0" />
          </Link>
        </li>
      ))}
      {hidden > 0 && (
        <li className="py-3 text-xs text-muted-foreground">
          Mais {plural(hidden, 'ocorrência em aberto', 'ocorrências em aberto')}.
        </li>
      )}
    </ul>
  );
}

export function PendenciasList({ cooperativeId }: { cooperativeId?: string | null }) {
  const { user } = useAuth();
  // O cache global não revalida ao voltar para a tela; aqui a lista precisa
  // sumir com o que o gestor acabou de resolver.
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['sicoob-gestor-pendencias', user?.id, cooperativeId],
    queryFn: () => loadGestorPendencias(cooperativeId ?? ''),
    enabled: Boolean(cooperativeId),
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  if (!cooperativeId) return null;
  return (
    <Card className="border-[1.5px]">
      <CardHeader>
        <CardTitle>Esperando a sua ação</CardTitle>
        <CardDescription>O que está parado na Singular, com atalho para resolver.</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading && <Skeleton className="h-16 w-full" />}
        {isError && (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">
            Não foi possível carregar as pendências.
            <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>
              Tentar novamente
            </Button>
          </div>
        )}
        {data && <PendenciasContent data={data} />}
      </CardContent>
    </Card>
  );
}
