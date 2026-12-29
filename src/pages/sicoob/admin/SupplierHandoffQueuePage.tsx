import { Link } from 'react-router-dom';
import { Factory, AlertTriangle, Clock } from 'lucide-react';
import { PageSEO } from '@/components/seo/PageSEO';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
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
import { usePendingSupplierHandoffs } from '@/hooks/sicoob/useSupplierHandoff';
import { rotuloStatusHandoff, varianteStatusHandoff } from '@/lib/sicoob/supplierHandoff';

function formatarData(valor: string): string {
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? '—' : data.toLocaleString('pt-BR');
}

function diasAguardando(valor: string): number {
  const inicio = new Date(valor).getTime();
  if (Number.isNaN(inicio)) return 0;
  return Math.floor((Date.now() - inicio) / 86_400_000);
}

export default function SupplierHandoffQueuePage() {
  const fila = usePendingSupplierHandoffs();
  const pendentes = fila.data ?? [];

  return (
    <>
      <PageSEO
        title="Passagem ao fornecedor - Sicoob"
        description="Pacotes enviados ao fornecedor aguardando aceite ou com divergência."
        path="/gestor/compras/fornecedores"
        noIndex
      />
      <div className="space-y-6">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <Factory className="h-6 w-6" /> Passagem ao fornecedor
          </h1>
          <p className="text-sm text-muted-foreground">
            Pacotes com versão comercial, arte aprovada e especificação enviados ao fornecedor. A produção
            fica bloqueada até o aceite.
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
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
              Aguardando resposta ({pendentes.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {fila.isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
            {!fila.isLoading && pendentes.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Nenhum pacote aguardando resposta do fornecedor.
              </p>
            )}
            {pendentes.length > 0 && (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Pedido</TableHead>
                    <TableHead>Cooperativa</TableHead>
                    <TableHead>Pacote</TableHead>
                    <TableHead>Situação</TableHead>
                    <TableHead>Enviado</TableHead>
                    <TableHead className="text-right">Ação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pendentes.map((item) => (
                    <TableRow key={item.handoff_id}>
                      <TableCell className="font-mono text-xs">
                        {item.order_number ?? item.order_id.slice(0, 8)}
                      </TableCell>
                      <TableCell>{item.cooperative_name ?? '—'}</TableCell>
                      <TableCell>#{item.sequence}</TableCell>
                      <TableCell>
                        <Badge variant={varianteStatusHandoff(item.status)}>
                          {rotuloStatusHandoff(item.status)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          {formatarData(item.sent_at)}
                          {diasAguardando(item.sent_at) > 0 && (
                            <span className="ml-1 font-medium text-foreground">
                              ({diasAguardando(item.sent_at)}d)
                            </span>
                          )}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button asChild size="sm" variant="outline">
                          <Link to={`/sicoob/pedidos/${item.order_id}`}>Abrir pedido</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}