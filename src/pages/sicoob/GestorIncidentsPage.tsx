import { Link } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';

import { BcpEmpty } from '@/components/common/BcpSurface';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MfaGate } from '@/components/layout/MfaGate';
import { PageSEO } from '@/components/seo/PageSEO';
import { Skeleton } from '@/components/ui/skeleton';
import { useLateOrderIncidents } from '@/hooks/sicoob/useOrderIncidents';
import { incidentCategoryLabel, incidentStatusLabel } from '@/lib/sicoob/orderIncidents';

function formatarData(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return iso;
  return data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

/**
 * PLA-T085: fila de ocorrências abertas com prazo vencido.
 * Antes a avaria virava e-mail e planilha; ninguém era cobrado pelo prazo.
 */
export default function GestorIncidentsPage() {
  const atrasadas = useLateOrderIncidents();
  const lista = atrasadas.data ?? [];

  return (
    <div className="container mx-auto space-y-6 py-6">
      <PageSEO
        title="Ocorrências em atraso"
        description="Ocorrências de avaria, falta e troca abertas com o prazo de resposta vencido."
        path="/gestor/ocorrencias"
        noIndex
      />
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Ocorrências em atraso</h1>
        <p className="text-muted-foreground">
          Avaria, falta, troca e atraso com prazo de resposta vencido. Abra o pedido para atribuir
          responsável, revisar o prazo ou registrar a solução.
        </p>
      </div>

      <MfaGate>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              {atrasadas.isLoading ? 'Carregando…' : `${lista.length} ocorrência(s) fora do prazo`}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {atrasadas.isLoading && <Skeleton className="h-24 w-full" />}
            {atrasadas.isError && (
              <p role="alert" className="text-sm text-destructive">
                Não foi possível carregar a fila.{' '}
                <button type="button" className="underline" onClick={() => void atrasadas.refetch()}>
                  Tentar de novo
                </button>
              </p>
            )}
            {!atrasadas.isLoading && !atrasadas.isError && lista.length === 0 && (
              <BcpEmpty title="Nenhuma ocorrência fora do prazo" description="Tudo em dia com os prazos combinados." />
            )}
            {lista.length > 0 && (
              <ul className="divide-y">
                {lista.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
                    <span className="font-mono text-xs">{item.protocol ?? 'sem protocolo'}</span>
                    <Badge variant="outline">{incidentCategoryLabel(item.categoria)}</Badge>
                    <Badge variant="secondary">{incidentStatusLabel(item.status)}</Badge>
                    <span className="text-xs text-muted-foreground">
                      prazo {formatarData(item.prazo_em)}
                    </span>
                    <span className="text-xs font-medium text-destructive tabular-nums">
                      {item.horas_atraso}h de atraso
                    </span>
                    {!item.responsavel_id && (
                      <Badge variant="destructive" className="h-5">sem responsável</Badge>
                    )}
                    <Link to={`/pedidos/${item.order_id}`} className="ml-auto text-xs text-primary underline">
                      Abrir pedido
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </MfaGate>
    </div>
  );
}
