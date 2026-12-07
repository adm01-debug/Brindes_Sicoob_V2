/**
 * Coluna com as consolidações já feitas na Singular. Antes disto o orçamento
 * consolidado simplesmente desaparecia da lista de pendentes, sem registro
 * visível de quando, por quem e com qual observação.
 */
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  useQuoteConsolidations,
  type QuoteConsolidationRow,
} from '@/hooks/quotes/useQuoteConsolidations';

const STATUS_ROTULO: Record<string, string> = {
  pending: 'Pendente',
  consolidated: 'Consolidado',
  in_production: 'Em produção',
  cancelled: 'Cancelada',
};

function dataHora(valor: string | null): string {
  if (!valor) return 'sem data';
  return format(new Date(valor), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });
}

function CardConsolidacao({ linha }: { linha: QuoteConsolidationRow }) {
  const numeros = linha.quotes
    .map((cotacao) => cotacao.quote_number)
    .filter(Boolean)
    .join(', ');
  return (
    <Card className="border-border/60">
      <CardContent className="space-y-1 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold">{dataHora(linha.created_at)}</span>
          <Badge variant="outline" className="text-[10px]">
            {STATUS_ROTULO[linha.status ?? ''] ?? linha.status ?? 'sem status'}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground">
          {linha.quotes.length} orçamento(s) · {linha.consolidated_by_name}
        </p>
        {numeros && <p className="truncate text-[11px] text-muted-foreground/80">#{numeros}</p>}
        {linha.notes?.trim() && <p className="text-xs">{linha.notes}</p>}
      </CardContent>
    </Card>
  );
}

function CorpoConsolidacoes({ singularId }: { singularId: string | null }) {
  const { data, isLoading, isError, error } = useQuoteConsolidations(singularId);
  if (isLoading) {
    return (
      <div className="py-10 text-center">
        <Loader2 className="mx-auto h-6 w-6 animate-spin" />
      </div>
    );
  }
  if (isError) {
    return (
      <p role="alert" className="flex items-start gap-2 py-6 text-sm text-destructive">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        Não foi possível carregar as consolidações
        {error instanceof Error ? `: ${error.message}` : null}
      </p>
    );
  }
  const linhas = data ?? [];
  if (linhas.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        Nenhuma consolidação registrada nesta Singular
      </p>
    );
  }
  return (
    <div className="space-y-3">
      {linhas.map((linha) => (
        <CardConsolidacao key={linha.id} linha={linha} />
      ))}
    </div>
  );
}

export function ConsolidationHistoryColumn({ singularId }: { singularId: string | null }) {
  const { data } = useQuoteConsolidations(singularId);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-lg font-bold">Consolidações feitas</h3>
        <Badge variant="secondary">{data?.length ?? 0} registros</Badge>
      </div>
      <ScrollArea className="h-[400px] rounded-2xl border border-border/50 bg-card/30 p-4">
        <CorpoConsolidacoes singularId={singularId} />
      </ScrollArea>
    </div>
  );
}
