import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  incidentDeadlineLabel,
  incidentDeadlineState,
  incidentSuggestedDeadline,
  type IncidentCategory,
} from "@/lib/sicoob/orderIncidents";
import { useAssignOrderIncident } from "@/hooks/sicoob/useOrderIncidents";

function variantDoPrazo(estado: ReturnType<typeof incidentDeadlineState>): "destructive" | "secondary" | "outline" {
  if (estado === "atrasada") return "destructive";
  if (estado === "vence_hoje") return "secondary";
  return "outline";
}

function paraInputLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${data.getFullYear()}-${pad(data.getMonth() + 1)}-${pad(data.getDate())}T${pad(data.getHours())}:${pad(data.getMinutes())}`;
}

const RESPONSAVEL_VAZIO = "";

/**
 * PLA-T085: define responsável e prazo da ocorrência sem mudar o status,
 * e mostra se o prazo já venceu.
 */
export function OrderIncidentAssignment({
  incidentId,
  responsavelId,
  prazoEm,
  status,
  categoria,
}: {
  incidentId: string;
  responsavelId: string | null;
  prazoEm: string | null;
  status: string;
  categoria: IncidentCategory;
}) {
  const atribuir = useAssignOrderIncident();
  const [responsavel, setResponsavel] = useState(responsavelId ?? RESPONSAVEL_VAZIO);
  const [prazo, setPrazo] = useState(paraInputLocal(prazoEm));

  const estado = incidentDeadlineState({ status, prazoEm });
  const encerrada = status === "resolvida" || status === "recusada";

  const sugerir = () => setPrazo(paraInputLocal(incidentSuggestedDeadline(categoria).toISOString()));

  const salvar = () => {
    atribuir.mutate({
      incidentId,
      responsavelId: responsavel.trim() ? responsavel.trim() : null,
      prazoEm: prazo ? new Date(prazo).toISOString() : null,
    });
  };

  return (
    <div className="space-y-2 rounded-md border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">Responsável e prazo</p>
        <Badge variant={variantDoPrazo(estado)} className="h-5">{incidentDeadlineLabel(estado)}</Badge>
      </div>

      {encerrada ? (
        <p className="text-xs text-muted-foreground">Ocorrência encerrada não tem mais prazo a cobrar.</p>
      ) : (
        <>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="space-y-1 text-xs">
              <span className="text-muted-foreground">Responsável (e-mail ou identificador)</span>
              <Input
                value={responsavel}
                onChange={(event) => setResponsavel(event.target.value)}
                placeholder="Quem responde por esta ocorrência"
                aria-label="Responsável pela ocorrência"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-muted-foreground">Prazo de resposta</span>
              <Input
                type="datetime-local"
                value={prazo}
                onChange={(event) => setPrazo(event.target.value)}
                aria-label="Prazo de resposta da ocorrência"
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={sugerir} type="button">
              Sugerir prazo
            </Button>
            <Button size="sm" onClick={salvar} disabled={atribuir.isPending}>
              {atribuir.isPending ? "Salvando…" : "Salvar atribuição"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
