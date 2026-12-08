import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Database, Loader2, Play, RefreshCw } from "lucide-react";

interface PlanNode {
  "Node Type"?: string;
  "Relation Name"?: string;
  "Total Cost"?: number;
  Plans?: PlanNode[];
}

interface PerformanceReport {
  id: string;
  executed_at: string | null;
  role_tested: string;
  table_name: string;
  execution_plan: unknown;
  total_time_ms: number | null;
  buffers_read: number | null;
  buffers_hit: number | null;
}

const ROLE_OPTIONS = ["anon", "authenticated", "supervisor", "admin", "dev", "service_role"];

function topNode(plan: unknown): PlanNode {
  const first = Array.isArray(plan) ? (plan[0] as Record<string, unknown> | undefined) : (plan as Record<string, unknown> | undefined);
  const root = first?.Plan;
  return (root as PlanNode | undefined) ?? {};
}

function planSummary(plan: unknown): { node: string; totalCost: string; seqScan: boolean } {
  const root = topNode(plan);
  const node = root["Node Type"] ?? "—";
  const totalCost = typeof root["Total Cost"] === "number" ? root["Total Cost"].toFixed(2) : "—";
  return { node, totalCost, seqScan: node === "Seq Scan" };
}

export function PerformanceReportPanel() {
  const { toast } = useToast();
  const [reports, setReports] = useState<PerformanceReport[]>([]);
  const [table, setTable] = useState("");
  const [role, setRole] = useState("authenticated");
  const [isLoading, setIsLoading] = useState(true);
  const [isRunning, setIsRunning] = useState(false);

  const loadReports = useCallback(async () => {
    setIsLoading(true);
    const { data, error } = await supabase
      .from("sicoob_performance_reports")
      .select("id, executed_at, role_tested, table_name, execution_plan, total_time_ms, buffers_read, buffers_hit")
      .order("executed_at", { ascending: false })
      .limit(20);

    if (error) {
      toast({ title: "Erro ao carregar relatórios", description: error.message, variant: "destructive" });
    } else {
      setReports((data ?? []) as PerformanceReport[]);
    }
    setIsLoading(false);
  }, [toast]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);


  const runMeasurement = async () => {
    setIsRunning(true);
    const { error } = await supabase.rpc("generate_sicoob_performance_report", {
      _role_name: role,
      _table_name: table,
    });
    if (error) {
      toast({ title: "Medição falhou", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Plano capturado", description: `Plano de ${table || "maior tabela"} registrado.` });
      await loadReports();
    }
    setIsRunning(false);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Database className="h-5 w-5 text-primary" />
          Relatórios de plano por perfil (EXPLAIN)
        </CardTitle>
        <CardDescription>
          Captura o plano de execução real do planejador para a tabela escolhida. Não executa a query
          (sem ANALYZE), então é seguro rodar contra produção.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-end">
          <div className="flex-1">
            <Label htmlFor="perf-table">Tabela pública</Label>
            <Input
              id="perf-table"
              value={table}
              onChange={(event) => setTable(event.target.value.trim())}
              placeholder="vazio = maior tabela com dados"
            />
          </div>
          <div className="w-full md:w-48">
            <Label htmlFor="perf-role">Perfil testado</Label>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger id="perf-role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROLE_OPTIONS.map((option) => (
                  <SelectItem key={option} value={option}>{option}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={runMeasurement} disabled={isRunning}>
            {isRunning ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Play className="mr-2 h-4 w-4" />}
            Medir
          </Button>
          <Button variant="outline" size="icon" onClick={loadReports} disabled={isLoading}>
            <RefreshCw className={isLoading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
          </Button>
        </div>

        {isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}

        {!isLoading && reports.length === 0 && (
          <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
            Nenhuma medição registrada. Escolha uma tabela e clique em “Medir” — o plano fica gravado com
            data, perfil e custo.
          </p>
        )}

        {reports.map((report) => {
          const summary = planSummary(report.execution_plan);
          return (
            <div key={report.id} className="rounded-lg border p-3">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Badge variant="secondary">{report.role_tested}</Badge>
                <span className="font-mono">{report.table_name}</span>
                <Badge variant={summary.seqScan ? "destructive" : "outline"}>{summary.node}</Badge>
                <span className="text-muted-foreground">custo {summary.totalCost}</span>
                <span className="text-muted-foreground">
                  buffers lidos {report.buffers_read ?? "—"} / hit {report.buffers_hit ?? "—"}
                </span>
                <span className="ml-auto text-xs text-muted-foreground">
                  {report.executed_at ? new Date(report.executed_at).toLocaleString("pt-BR") : "—"}
                </span>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

export default PerformanceReportPanel;