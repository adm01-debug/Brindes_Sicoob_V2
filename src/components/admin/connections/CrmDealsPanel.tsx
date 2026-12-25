import { useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useCrmDeals } from "@/hooks/useCrmDeals";
import { crmDealStageLabel, type CrmDeal } from "@/services/crmDealsService";
import { CrmDealDialog } from "./CrmDealDialog";
import { CrmDealEventsPanel } from "./CrmDealEventsPanel";

function stageVariant(stage: string): "success" | "destructive" | "secondary" {
  if (stage === "ganho") return "success";
  if (stage === "perdido") return "destructive";
  return "secondary";
}

function formatValue(value: number | string, currency: string): string {
  const numeric = Number(value ?? 0);
  try {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: currency || "BRL" }).format(numeric);
  } catch {
    return `${currency || "BRL"} ${numeric.toFixed(2)}`;
  }
}

function DealRow({ deal, onEdit, onDelete, busy }: {
  deal: CrmDeal;
  onEdit: (deal: CrmDeal) => void;
  onDelete: (deal: CrmDeal) => void;
  busy: boolean;
}) {
  const [mostrarEventos, setMostrarEventos] = useState(false);
  return (
    <li className="py-2 text-sm">
    <div className="flex flex-wrap items-center gap-3">
      {deal.seller_color && (
        <span className="h-4 w-4 shrink-0 rounded-full border" style={{ backgroundColor: deal.seller_color }} title={`Vendedor: ${deal.seller_email ?? "—"}`} aria-hidden />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{deal.title}</p>
        <p className="truncate text-xs text-muted-foreground">
          {deal.company_name ?? "Sem empresa"}
          {deal.seller_email ? ` · ${deal.seller_email}` : ""}
          {deal.quote_id ? " · orçamento vinculado" : ""}
        </p>
      </div>
      <span className="tabular-nums">{formatValue(deal.value, deal.currency)}</span>
      <Badge variant={stageVariant(deal.stage)} className="h-5">{crmDealStageLabel(deal.stage)}</Badge>
      <Button variant="ghost" size="icon" aria-label={`Editar ${deal.title}`} disabled={busy} onClick={() => onEdit(deal)}>
        <Pencil className="h-4 w-4" />
      </Button>
      <Button variant="ghost" size="icon" aria-label={`Excluir ${deal.title}`} disabled={busy} onClick={() => onDelete(deal)}>
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
    {deal.source_system && (
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <Badge variant="outline" className="h-5">Veio de {deal.source_system}</Badge>
        <button
          type="button"
          className="text-xs underline text-muted-foreground"
          aria-expanded={mostrarEventos}
          onClick={() => setMostrarEventos((aberto) => !aberto)}
        >
          {mostrarEventos ? "Ocultar histórico externo" : "Ver histórico externo"}
        </button>
      </div>
    )}
    {mostrarEventos && <div className="mt-2"><CrmDealEventsPanel dealId={deal.id} /></div>}
    </li>
  );
}

/** Negócios do CRM nativo (tabela crm_deals), com criação, edição e exclusão direto no painel. */
export function CrmDealsPanel() {
  const { list, remove } = useCrmDeals();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CrmDeal | null>(null);

  const openNew = () => { setEditing(null); setDialogOpen(true); };
  const openEdit = (deal: CrmDeal) => { setEditing(deal); setDialogOpen(true); };

  const deals = list.data ?? [];

  return (
    <div className="space-y-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium">Negócios do CRM</p>
          <p className="text-xs text-muted-foreground">
            Negócios criados ao sincronizar orçamentos ou cadastrados manualmente aqui.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={openNew}>
          <Plus className="mr-2 h-4 w-4" />Novo negócio
        </Button>
      </div>

      {list.isLoading && <Skeleton className="h-16 w-full" />}
      {list.isError && (
        <p role="alert" className="text-sm text-destructive">
          Não foi possível carregar os negócios.{" "}
          <button type="button" className="underline" onClick={() => void list.refetch()}>Tentar de novo</button>
        </p>
      )}
      {!list.isLoading && !list.isError && deals.length === 0 && (
        <p className="text-sm text-muted-foreground">Nenhum negócio no CRM ainda.</p>
      )}
      {deals.length > 0 && (
        <ul className="divide-y">
          {deals.map((deal) => (
            <DealRow
              key={deal.id}
              deal={deal}
              busy={remove.isPending}
              onEdit={openEdit}
              onDelete={(target) => remove.mutate(target.id)}
            />
          ))}
        </ul>
      )}

      <CrmDealDialog open={dialogOpen} deal={editing} onOpenChange={(open) => { setDialogOpen(open); if (!open) setEditing(null); }} />
    </div>
  );
}