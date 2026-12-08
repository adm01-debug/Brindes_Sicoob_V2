import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, ShieldAlert, Database, Code, BarChart3, Loader2, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';

interface RlsGap {
  table: string;
  rls_enabled: boolean;
  policy_count: number;
  missing_ops: string[] | null;
  severity: 'critical' | 'high' | 'medium' | 'ok';
}

interface SecurityHealth {
  rls_health?: number | string;
  recent_admin_changes?: number;
  last_check?: string;
}

/** Nota de cobertura: percentual de tabelas com RLS aplicado e sem operacao faltando. */
function rlsCoverageScore(gaps: RlsGap[]): number | null {
  const total = gaps.length;
  if (total === 0) return null;
  const falhas = gaps.filter((g) => !g.rls_enabled || (g.missing_ops ?? []).length > 0).length;
  return Math.round(((total - falhas) / total) * 100);
}

const SEVERITY_CLASS: Record<string, string> = {
  critical: 'bg-destructive/10 text-destructive border-destructive/30',
  high: 'bg-warning/10 text-warning border-warning/30',
  medium: 'bg-muted text-muted-foreground',
  ok: 'bg-success/10 text-success border-success/30',
};

function KpiCard({
  icon,
  iconClass,
  label,
  value,
  valueClass,
  hint,
  cardClass,
}: {
  icon: LucideIcon;
  iconClass: string;
  label: string;
  value: ReactNode;
  valueClass?: string;
  hint: string;
  cardClass?: string;
}) {
  const Icone = icon;
  return (
    <Card className={cardClass}>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Icone className={iconClass} />
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className={cn('text-2xl font-bold', valueClass)}>{value}</div>
        <p className="text-xs text-muted-foreground mt-1">{hint}</p>
      </CardContent>
    </Card>
  );
}

function RlsGapRow({ gap }: { gap: RlsGap }) {
  const faltando = (gap.missing_ops ?? []).join(', ');
  return (
    <div className="flex justify-between items-start p-3 bg-muted/30 rounded-lg gap-3">
      <div className="min-w-0">
        <p className="font-medium font-mono text-xs truncate">{gap.table}</p>
        <p className="text-xs text-muted-foreground">
          {gap.rls_enabled ? `RLS ativa · ${gap.policy_count} policy(s)` : 'RLS desligada'}
          {faltando ? ` · falta ${faltando}` : ''}
        </p>
      </div>
      <Badge variant="outline" className={SEVERITY_CLASS[gap.severity] ?? ''}>
        {gap.severity}
      </Badge>
    </div>
  );
}

function RlsGapsPanel({ gaps }: { gaps: RlsGap[] }) {
  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="w-5 h-5" />
          Pendencias de RLS medidas
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[500px] pr-4">
          {gaps.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              Nenhuma tabela com RLS pendente neste momento.
            </p>
          ) : (
            <div className="space-y-3">
              {gaps.map((gap) => <RlsGapRow key={gap.table} gap={gap} />)}
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

function AuditSummaryCard({ criticos }: { criticos: number }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Resumo</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="p-4 rounded-md border border-dashed text-sm">
          <p className="font-medium font-mono text-xs mb-1 text-primary">Fonte dos numeros</p>
          <p className="text-muted-foreground">
            check_security_health() e audit_rls_coverage() — lidos do banco a cada minuto.
          </p>
        </div>
        <div className="mt-6 pt-6 border-t">
          <h4 className="font-semibold mb-2">Leitura do auditor</h4>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {criticos === 0
              ? 'Nenhuma pendencia critica de RLS no momento desta medicao.'
              : `${criticos} tabela(s) exigem atencao de RLS antes de expor dado sensivel.`}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function useAuditQueries() {
  const health = useQuery({
    queryKey: ['admin', 'audit-enterprise', 'security-health'],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('check_security_health' as never);
      if (error) throw error;
      return (data ?? {}) as SecurityHealth;
    },
  });

  const coverage = useQuery({
    queryKey: ['admin', 'audit-enterprise', 'rls-coverage'],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('audit_rls_coverage' as never);
      if (error) throw error;
      const rows = (data ?? []) as unknown as RlsGap[];
      return Array.isArray(rows) ? rows : [];
    },
  });

  return { health, coverage };
}

type AuditQueries = ReturnType<typeof useAuditQueries>;

function describeHealth(health: AuditQueries['health'], coverage: AuditQueries['coverage']) {
  return {
    isLoading: health.isLoading || coverage.isLoading,
    isError: health.isError || coverage.isError,
    errorMessage: (health.error ?? coverage.error)?.message ?? 'erro desconhecido',
    rlsHealth: health.data?.rls_health ?? '—',
    adminChanges: health.data?.recent_admin_changes ?? 0,
  };
}

function describeCoverage(gaps: RlsGap[], hasData: boolean) {
  const score = hasData ? rlsCoverageScore(gaps) : null;
  return {
    label: score === null ? '—' : `${score}%`,
    hint: score === null ? 'Nenhuma pendencia encontrada' : `${gaps.length} tabela(s) com pendencia`,
    criticos: gaps.filter((g) => g.severity === 'critical' || g.severity === 'high').length,
  };
}

function AuditLoadingState() {
  return (
    <div className="container mx-auto py-16 flex items-center justify-center gap-2 text-muted-foreground">
      <Loader2 className="h-5 w-5 animate-spin" />
      Medindo o estado real do sistema…
    </div>
  );
}

function AuditErrorState({ message }: { message: string }) {
  return (
    <div className="container mx-auto py-16 space-y-2">
      <h1 className="text-2xl font-bold">Auditoria Enterprise</h1>
      <p className="text-destructive text-sm">Nao foi possivel medir: {message}</p>
      <p className="text-xs text-muted-foreground">
        Os numeros deste painel vem do banco. Sem resposta do banco, nada e exibido para nao passar falsa seguranca.
      </p>
    </div>
  );
}

export default function AuditEnterprisePage() {
  const { health, coverage } = useAuditQueries();
  const estado = describeHealth(health, coverage);
  const gaps = coverage.data ?? [];
  const cob = describeCoverage(gaps, Boolean(coverage.data));

  if (estado.isLoading) return <AuditLoadingState />;
  if (estado.isError) return <AuditErrorState message={estado.errorMessage} />;

  return (
    <div className="container mx-auto py-8 space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl font-bold tracking-tight">Auditoria Enterprise</h1>
        <p className="text-muted-foreground text-lg">
          Numeros medidos agora no banco — nao e inventario estatico.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <KpiCard icon={CheckCircle2} iconClass="w-4 h-4 text-primary" label="Nota da RLS"
          value={estado.rlsHealth} valueClass="text-primary" hint="Ultima auditoria registrada"
          cardClass="bg-primary/5 border-primary/20" />
        <KpiCard icon={ShieldAlert} iconClass="w-4 h-4 text-destructive" label="Riscos Ativos"
          value={cob.criticos} valueClass={cob.criticos > 0 ? 'text-destructive' : undefined}
          hint="Tabelas com RLS critica ou alta pendente" />
        <KpiCard icon={Database} iconClass="w-4 h-4 text-blue-500" label="RLS Coverage"
          value={cob.label} hint={cob.hint} />
        <KpiCard icon={Code} iconClass="w-4 h-4 text-green-500" label="Mudancas de admin"
          value={estado.adminChanges} hint="Ultimas 24h" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <RlsGapsPanel gaps={gaps} />
        <AuditSummaryCard criticos={cob.criticos} />
      </div>
    </div>
  );
}