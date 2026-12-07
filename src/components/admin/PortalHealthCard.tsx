import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Activity, AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";

interface ProbeRun {
  id: number;
  status_code: number | null;
  latency_ms: number | null;
  ok: boolean;
  error_message: string | null;
  probed_at: string;
}

interface ProbeListProps {
  checked: ProbeRun[];
  upCount: number;
  isLoading: boolean;
  hasError: boolean;
}

function ProbeList({ checked, upCount, isLoading, hasError }: ProbeListProps) {
  if (hasError) {
    return <p className="text-sm text-destructive">Não foi possível ler o histórico de verificações.</p>;
  }
  if (isLoading) return <p className="text-sm text-muted-foreground">Carregando histórico...</p>;
  if (checked.length === 0) {
    return <p className="text-sm text-muted-foreground">Nenhuma verificação registrada ainda.</p>;
  }
  return (
    <>
      <p className="text-sm">
        <span className="font-semibold">{upCount}</span> de {checked.length} verificações recentes com sucesso.
      </p>
      <ul className="space-y-1">
        {checked.slice(0, 5).map((run) => (
          <li key={run.id} className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5">
              {run.ok ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-green-600" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />
              )}
              {run.ok ? `HTTP ${run.status_code ?? '-'}` : (run.error_message ?? 'falha')}
            </span>
            <span className="flex items-center gap-1 text-muted-foreground">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {format(new Date(run.probed_at), "dd/MM HH:mm", { locale: ptBR })}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * EDG-45: mostra o resultado do monitor de disponibilidade do portal.
 * A sonda roda por pg_cron a cada 5 minutos e grava em `health_probe_runs`.
 */
export function PortalHealthCard() {
  const { data: runs = [], isLoading, error } = useQuery({
    queryKey: ["portal-health-probe-runs"],
    refetchInterval: 60_000,
    queryFn: async (): Promise<ProbeRun[]> => {
      const { data, error } = await supabase
        .from("health_probe_runs")
        .select("id, status_code, latency_ms, ok, error_message, probed_at")
        .order("probed_at", { ascending: false })
        .limit(12);
      if (error) throw error;
      return (data ?? []) as ProbeRun[];
    },
  });

  const checked = runs.filter((run) => !run.error_message?.startsWith("pendente"));
  const upCount = checked.filter((run) => run.ok).length;
  const isDown = checked.length > 0 && checked.slice(0, 3).every((run) => !run.ok);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" />
            <CardTitle className="text-base">Disponibilidade do portal</CardTitle>
          </div>
          <HealthBadge isLoading={isLoading} hasError={Boolean(error)} isDown={isDown} hasData={checked.length > 0} />
        </div>
        <CardDescription>
          Verificação automática a cada 5 minutos. Três falhas seguidas geram aviso para os administradores.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <ProbeList checked={checked} upCount={upCount} isLoading={isLoading} hasError={Boolean(error)} />
      </CardContent>
    </Card>
  );
}

interface HealthBadgeProps {
  isLoading: boolean;
  hasError: boolean;
  isDown: boolean;
  hasData: boolean;
}

function HealthBadge({ isLoading, hasError, isDown, hasData }: HealthBadgeProps) {
  if (isLoading) return <Badge variant="secondary">verificando</Badge>;
  if (hasError) return <Badge variant="destructive">sem leitura</Badge>;
  if (!hasData) return <Badge variant="secondary">sem dados</Badge>;
  if (isDown) return <Badge variant="destructive">fora do ar</Badge>;
  return <Badge className="bg-green-100 text-green-800">no ar</Badge>;
}