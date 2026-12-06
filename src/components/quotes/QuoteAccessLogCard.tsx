import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { AlertTriangle, Download, Eye, Link2, RefreshCw, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useQuoteAccessLog, type QuoteAccessEntry } from '@/hooks/useQuoteAccessLog';

const ROTULOS: Record<string, { texto: string; icone: typeof Eye }> = {
  viewed: { texto: 'Proposta aberta', icone: Eye },
  pdf_downloaded: { texto: 'PDF baixado', icone: Download },
  approval_link_shared: { texto: 'Link de aprovação compartilhado', icone: Link2 },
};

function dataHora(valor: string | null): string {
  if (!valor) return '-';
  return format(new Date(valor), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });
}

function origem(entrada: QuoteAccessEntry): string | null {
  const partes = [entrada.ip_address, entrada.user_agent?.slice(0, 60)].filter(Boolean);
  return partes.length > 0 ? partes.join(' · ') : null;
}

function LinhaAcesso({ entrada }: { entrada: QuoteAccessEntry }) {
  const rotulo = ROTULOS[entrada.action] ?? { texto: entrada.action, icone: ShieldCheck };
  const Icone = rotulo.icone;
  const detalhe = origem(entrada);
  return (
    <li className="flex items-start gap-3 border-b border-border/50 py-2.5 last:border-0">
      <span className="shrink-0 rounded-lg bg-primary/10 p-1.5 text-primary">
        <Icone className="h-3.5 w-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{rotulo.texto}</p>
        <p className="text-xs text-muted-foreground">
          {entrada.user_name} · {dataHora(entrada.created_at)}
        </p>
        {detalhe && (
          <p className="truncate font-mono text-[11px] text-muted-foreground/80">{detalhe}</p>
        )}
      </div>
    </li>
  );
}

function CorpoAcessos({
  isLoading,
  error,
  entries,
}: Pick<ReturnType<typeof useQuoteAccessLog>, 'isLoading' | 'error' | 'entries'>) {
  if (isLoading && entries.length === 0) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }
  if (error) {
    return (
      <p className="flex items-center gap-2 text-sm text-destructive">
        <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
      </p>
    );
  }
  if (entries.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nenhum acesso registrado ainda. Aberturas, downloads de PDF e compartilhamentos do link de
        aprovação aparecem aqui.
      </p>
    );
  }
  return (
    <ul className="divide-y-0">
      {entries.map((entrada) => (
        <LinhaAcesso key={entrada.id} entrada={entrada} />
      ))}
    </ul>
  );
}

export function QuoteAccessLogCard({ quoteId }: { quoteId: string }) {
  const { entries, isLoading, error, reload } = useQuoteAccessLog(quoteId);
  return (
    <Card className="print:hidden">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
        <CardTitle className="flex items-center gap-2 font-display text-base">
          <ShieldCheck className="h-4 w-4 text-primary" /> Acessos
          {entries.length > 0 && (
            <Badge variant="outline" className="text-[10px]">
              {entries.length}
            </Badge>
          )}
        </CardTitle>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Atualizar acessos"
          disabled={isLoading}
          onClick={() => void reload()}
        >
          <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
        </Button>
      </CardHeader>
      <CardContent>
        <CorpoAcessos isLoading={isLoading} error={error} entries={entries} />
      </CardContent>
    </Card>
  );
}
