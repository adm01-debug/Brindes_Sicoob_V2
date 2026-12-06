/**
 * Painel das concessões de escopo FULL aprovadas.
 * Mostra quem recebeu, por qual operação, com qual justificativa, de qual IP e
 * até quando a chave vale — o registro existia no banco e não tinha tela.
 */
import { AlertTriangle, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { useFullScopeGrants, type FullScopeGrantRow } from './useFullScopeGrants';

const OPERACOES: Record<string, string> = {
  issue: 'Emissão',
  rotate: 'Rotação',
  update: 'Edição',
};

function dataHora(valor: string | null): string {
  if (!valor) return '—';
  return format(new Date(valor), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });
}

function quantasVerificacoes(valor: FullScopeGrantRow['verifications_applied']): number {
  if (Array.isArray(valor)) return valor.length;
  if (valor && typeof valor === 'object') return Object.keys(valor).length;
  return 0;
}

function linhaTecnica(row: FullScopeGrantRow): string {
  return [
    row.key_prefix ? `chave ${row.key_prefix}…` : 'chave não informada',
    row.key_expires_at ? `vale até ${dataHora(row.key_expires_at)}` : null,
    row.ip_address,
    row.request_id ? `req ${row.request_id}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

function CabecalhoConcessao({ row }: { row: FullScopeGrantRow }) {
  const quem = row.granted_to_name ?? row.granted_to_email ?? row.granted_to_user_id ?? '—';
  const mostraEmail = Boolean(row.granted_to_name && row.granted_to_email);
  const verificacoes = quantasVerificacoes(row.verifications_applied);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant="outline" className="text-[10px]">
        {OPERACOES[row.operation ?? ''] ?? row.operation ?? 'Operação não informada'}
      </Badge>
      <span className="font-medium text-foreground">{quem}</span>
      {mostraEmail && <span className="text-muted-foreground">({row.granted_to_email})</span>}
      <span className="text-muted-foreground">· {dataHora(row.granted_at)}</span>
      {verificacoes > 0 && (
        <Badge variant="secondary" className="text-[10px]">
          {verificacoes} verificação(ões)
        </Badge>
      )}
    </div>
  );
}

function LinhaConcessao({ row }: { row: FullScopeGrantRow }) {
  return (
    <div className="space-y-1 border-b border-border/50 py-3 text-xs last:border-0">
      <CabecalhoConcessao row={row} />
      <p className="text-muted-foreground">
        <span className="font-medium text-foreground">Justificativa:</span>{' '}
        {row.justification?.trim() || 'não informada'}
      </p>
      <p className="font-mono text-[11px] text-muted-foreground/80">{linhaTecnica(row)}</p>
    </div>
  );
}

function CorpoConcessoes({
  loading,
  error,
  rows,
}: Pick<ReturnType<typeof useFullScopeGrants>, 'loading' | 'error' | 'rows'>) {
  if (loading && rows.length === 0) {
    return (
      <div className="space-y-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
    );
  }
  if (error) {
    return (
      <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        Não foi possível carregar as concessões de escopo FULL. Isto não é uma lista vazia: {error}
      </p>
    );
  }
  if (rows.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">Nenhuma concessão de escopo FULL registrada.</p>
    );
  }
  return (
    <ScrollArea className="h-[520px] pr-3">
      {rows.map((row, indice) => (
        <LinhaConcessao key={row.audit_id ?? `${row.request_id}-${indice}`} row={row} />
      ))}
    </ScrollArea>
  );
}

export function FullScopeGrantsPanel() {
  const { rows, total, loading, error, busca, setBusca, reload } = useFullScopeGrants();
  return (
    <Card>
      <CardHeader className="space-y-3 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4 text-primary" /> Concessões FULL
            {total > 0 && (
              <Badge variant="outline" className="text-[10px]">
                {total}
              </Badge>
            )}
          </CardTitle>
          <Button
            variant="outline"
            size="sm"
            aria-label="Atualizar concessões FULL"
            disabled={loading}
            onClick={() => void reload()}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Filtrar por pessoa, e-mail, prefixo da chave ou operação"
            aria-label="Filtrar concessões FULL"
            className="pl-9"
          />
        </div>
      </CardHeader>
      <CardContent>
        <CorpoConcessoes loading={loading} error={error} rows={rows} />
      </CardContent>
    </Card>
  );
}
