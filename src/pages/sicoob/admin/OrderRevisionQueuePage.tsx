import { Link } from 'react-router-dom';
import { AlertTriangle, GitPullRequestArrow } from 'lucide-react';
import { PageSEO } from '@/components/seo/PageSEO';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { usePendingOrderRevisions } from '@/hooks/sicoob/useOrderRevision';
import { formatarMoeda, rotuloEscopo, variacaoTotal } from '@/lib/sicoob/orderRevision';

function formatarData(valor: string): string {
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? '—' : data.toLocaleString('pt-BR');
}

export default function OrderRevisionQueuePage() {
  const fila = usePendingOrderRevisions();
  const pendentes = fila.data ?? [];

  return (
    <>
      <PageSEO
        title="Revisões de pedido - Sicoob"
        description="Revisões e cancelamentos parciais aguardando decisão."
        path="/gestor/compras/revisoes"
        noIndex
      />
      <div className="space-y-6">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <GitPullRequestArrow className="h-6 w-6" /> Revisões de pedido
          </h1>
          <p className="text-sm text-muted-foreground">
            Ajustes pedidos depois da aprovação. Aprovar reabre a arte e o pacote enviado ao fornecedor.
          </p>
        </div>

        {fila.error && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Não foi possível carregar a fila</AlertTitle>
            <AlertDescription>{(fila.error as Error).message}</AlertDescription>
          </Alert>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Aguardando decisão ({pendentes.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {fila.isLoading && <p className="text-sm text-muted-foreground">Carregando...</p>}
            {!fila.isLoading && pendentes.length === 0 && (
              <p className="text-sm text-muted-foreground">Nenhuma revisão pendente.</p>
            )}
            {pendentes.length > 0 && (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Pedido</TableHead>
                    <TableHead>Escopo</TableHead>
                    <TableHead>Item</TableHead>
                    <TableHead>Quantidade</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Espera</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pendentes.map((linha) => (
                    <TableRow key={linha.change_id}>
                      <TableCell className="font-medium">#{linha.order_number ?? linha.order_id.slice(0, 8)}</TableCell>
                      <TableCell>{rotuloEscopo(linha.escopo)}</TableCell>
                      <TableCell>{linha.item_nome ?? '—'}</TableCell>
                      <TableCell>{linha.quantidade_antes ?? '—'} {'->'} {linha.quantidade_depois ?? 'cancelado'}</TableCell>
                      <TableCell>
                        {formatarMoeda(linha.total_antes)}
                        <span className="ml-1 text-xs text-muted-foreground">
                          ({variacaoTotal(linha).toFixed(2)})
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge variant={linha.dias_aguardando >= 2 ? 'destructive' : 'secondary'}>
                          {linha.dias_aguardando}d
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button asChild size="sm" variant="outline">
                          <Link to={`/sicoob/pedidos/${linha.order_id}`}>Abrir pedido</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            <p className="mt-3 text-xs text-muted-foreground">
              Solicitado em: {pendentes[0] ? formatarData(pendentes[0].solicitado_em) : '—'}
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  );
}