import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  crmDealEventActionLabel,
  listCrmDealEvents,
  type CrmDealEvent,
} from "@/services/crmDealsService";

function actionVariant(action: CrmDealEvent["action"]): "success" | "secondary" | "outline" {
  if (action === "criou") return "success";
  if (action === "atualizou") return "secondary";
  return "outline";
}

function formatarData(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return iso;
  return data.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

/**
 * EDG-13: histórico dos eventos externos que formaram ou alteraram o negócio.
 * Sem isso o operador vê o negócio mudar sem saber que veio de fora do sistema.
 */
export function CrmDealEventsPanel({ dealId }: { dealId: string }) {
  const eventos = useQuery({
    queryKey: ["crm-deal-events", dealId],
    queryFn: () => listCrmDealEvents(dealId),
    enabled: Boolean(dealId),
  });

  if (eventos.isLoading) return <Skeleton className="h-10 w-full" />;

  if (eventos.isError) {
    return (
      <p role="alert" className="text-xs text-destructive">
        Não foi possível carregar o histórico externo.{" "}
        <button type="button" className="underline" onClick={() => void eventos.refetch()}>
          Tentar de novo
        </button>
      </p>
    );
  }

  const lista = eventos.data ?? [];
  if (lista.length === 0) {
    return <p className="text-xs text-muted-foreground">Nenhum evento externo recebido para este negócio.</p>;
  }

  return (
    <ul className="space-y-1">
      {lista.map((evento) => (
        <li key={evento.id} className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge variant={actionVariant(evento.action)} className="h-5">{crmDealEventActionLabel(evento.action)}</Badge>
          <span className="font-mono">{evento.source_system}</span>
          <span className="truncate">{evento.event_type}</span>
          <span className="ml-auto tabular-nums">{formatarData(evento.created_at)}</span>
        </li>
      ))}
    </ul>
  );
}
