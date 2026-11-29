import { Link } from "react-router-dom";
import { AlertTriangle, CheckCircle2, Info, Loader2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { useSmartAlerts, type SmartAlert } from "@/hooks/bi/useSmartAlerts";
import { cn } from "@/lib/utils";

/**
 * Alertas inteligentes do painel (ADM-41). Cada linha vem de uma regra real
 * em `useSmartAlerts`; sem ocorrência, o widget diz que não há nada pendente
 * em vez de mostrar um alerta inventado.
 */
const ALERT_STYLE: Record<SmartAlert["type"], { icon: typeof Info; className: string }> = {
  warning: { icon: AlertTriangle, className: "text-warning border-warning/40 bg-warning/5" },
  info: { icon: Info, className: "text-primary border-primary/40 bg-primary/5" },
  success: { icon: CheckCircle2, className: "text-success border-success/40 bg-success/5" },
};

const SEVERITY_LABEL: Record<SmartAlert["severity"], string> = {
  high: "Alta",
  medium: "Média",
  low: "Baixa",
};

function AlertRow({ alert }: { readonly alert: SmartAlert }) {
  const style = ALERT_STYLE[alert.type];
  const Icon = style.icon;
  const body = (
    <div className={cn("flex items-start gap-2.5 rounded-lg border p-2.5 transition-colors", style.className, alert.href && "hover:brightness-95")}>
      <Icon className="h-4 w-4 shrink-0 mt-0.5" />
      <div className="min-w-0 flex-1">
        <p className="text-sm leading-snug">{alert.message}</p>
        <Badge variant="outline" className="mt-1 text-[10px]">{SEVERITY_LABEL[alert.severity]}</Badge>
      </div>
    </div>
  );
  return alert.href ? <Link to={alert.href} className="block">{body}</Link> : body;
}

export function SmartAlertsWidget() {
  const { data, isLoading, isError } = useSmartAlerts();

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 py-6 justify-center text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Analisando a operação…
      </div>
    );
  }

  if (isError) {
    return <p className="text-sm text-muted-foreground py-6 text-center">Não foi possível analisar os alertas agora.</p>;
  }

  if (!data || data.length === 0) {
    return (
      <div className="flex items-center gap-2 py-6 justify-center text-sm text-muted-foreground">
        <CheckCircle2 className="h-4 w-4 text-success" /> Nenhum alerta: operação em dia.
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {data.map((alert) => <AlertRow key={alert.id} alert={alert} />)}
    </div>
  );
}
