import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2, PackageCheck, PackageX } from 'lucide-react';
import { useCampaignClosing, useCampaignClosingSummary } from '@/hooks/sicoob/useCampaignClosing';
import {
  agruparPorDestino,
  motivoPendencia,
  resumoEmTexto,
  situacaoDaLinha,
  type CampaignClosingRow,
} from '@/lib/sicoob/campaignClosing';

const moeda = (valor: number) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function LinhaDoExtrato({ row }: { row: CampaignClosingRow }) {
  const situacao = situacaoDaLinha(row);
  const fechado = situacao.rotulo === 'Fechado';
  return (
    <TableRow>
      <TableCell className="font-medium">{row.product_name}</TableCell>
      <TableCell className="text-muted-foreground">{row.pa_nome ?? '—'}</TableCell>
      <TableCell>{row.distributed}/{row.quantity}</TableCell>
      <TableCell>
        <Badge variant={fechado ? 'secondary' : 'outline'} className="gap-1">
          {fechado ? <PackageCheck className="h-3 w-3" /> : <PackageX className="h-3 w-3" />}
          {situacao.rotulo}
        </Badge>
      </TableCell>
      <TableCell className="text-muted-foreground">{situacao.detalhe}</TableCell>
      <TableCell className="text-right">
        {row.incident_value > 0 ? moeda(row.incident_value) : '—'}
      </TableCell>
    </TableRow>
  );
}

function ResumoDosDestinos({ rows }: { rows: CampaignClosingRow[] }) {
  const destinos = agruparPorDestino(rows);
  if (destinos.length === 0) return null;
  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {destinos.map(destino => (
        <div key={destino.paId} className="rounded-lg border p-3">
          <p className="text-sm font-medium">{destino.pa_nome}</p>
          <p className="text-xs text-muted-foreground">
            {destino.quantidade} un. · {destino.pendente > 0 ? `${destino.pendente} sem destino` : 'tudo distribuído'}
            {destino.perdido > 0 ? ` · perda ${moeda(destino.perdido)}` : ''}
          </p>
        </div>
      ))}
    </div>
  );
}

function CorpoDoFechamento({ rows, campaignId }: { rows: CampaignClosingRow[]; campaignId: string }) {
  const summary = useCampaignClosingSummary(campaignId);
  const pendencia = summary.data ? motivoPendencia(summary.data) : null;
  return (
    <>
      {summary.data && (
        <div className="space-y-1 text-sm">
          {resumoEmTexto(summary.data).map(linha => <p key={linha} className="text-muted-foreground">{linha}</p>)}
          {summary.data.pode_encerrar ? (
            <p className="font-medium text-success">Pode encerrar: tudo distribuído e sem lote em aberto.</p>
          ) : (
            <p className="font-medium text-warning-foreground dark:text-warning">{pendencia ?? 'Ainda há pendência para encerrar.'}</p>
          )}
        </div>
      )}
      <ResumoDosDestinos rows={rows} />
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Produto</TableHead>
              <TableHead>Destino</TableHead>
              <TableHead>Distribuído</TableHead>
              <TableHead>Situação</TableHead>
              <TableHead>Detalhe</TableHead>
              <TableHead className="text-right">Perda</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(row => <LinhaDoExtrato key={`${row.order_item_id}-${row.pa_id ?? 'sem'}`} row={row} />)}
          </TableBody>
        </Table>
      </div>
    </>
  );
}

export function CampaignClosingCard({ campaignId, campaignName }: { campaignId: string; campaignName: string }) {
  const { data, isLoading, error } = useCampaignClosing(campaignId);
  const rows = data ?? [];
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Fechamento da campanha</CardTitle>
        <CardDescription>
          Prova de que {campaignName} fecha por destino: quanto foi distribuído, produzido, perdido
          e quanto voltou como crédito ou reembolso ao cooperado.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading && <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
        {error && <p className="text-sm text-destructive">Não foi possível carregar o fechamento.</p>}
        {!isLoading && !error && rows.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhum pedido vinculado a esta campanha ainda.</p>
        )}
        {rows.length > 0 && <CorpoDoFechamento rows={rows} campaignId={campaignId} />}
      </CardContent>
    </Card>
  );
}
