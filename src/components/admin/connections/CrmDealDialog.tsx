import { useEffect, useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCrmDeals } from "@/hooks/useCrmDeals";
import type { CrmDeal } from "@/services/crmDealsService";
import {
  buildCrmDealPayload, CRM_DEAL_STAGES, dealToForm, EMPTY_CRM_DEAL_FORM, type CrmDealMode, type CrmDealFormState,
} from "./crmDealForm";

type FieldSetter = (key: keyof CrmDealFormState) => (event: { target: { value: string } }) => void;

function DealFields({ mode, form, set }: { mode: CrmDealMode; form: CrmDealFormState; set: FieldSetter }) {
  const isCreate = mode === "create";
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1 sm:col-span-2">
        <Label htmlFor="crm-deal-title">Título</Label>
        <Input id="crm-deal-title" value={form.title} onChange={set("title")} maxLength={200} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="crm-deal-value">Valor</Label>
        <Input id="crm-deal-value" value={form.value} onChange={set("value")} inputMode="decimal" placeholder="0,00" />
      </div>
      <div className="space-y-1">
        <Label htmlFor="crm-deal-currency">Moeda</Label>
        <Input id="crm-deal-currency" value={form.currency} onChange={set("currency")} maxLength={3} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="crm-deal-stage">Etapa</Label>
        <select
          id="crm-deal-stage"
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          value={form.stage}
          onChange={set("stage")}
        >
          {CRM_DEAL_STAGES.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="crm-deal-close">Previsão de fechamento</Label>
        <Input id="crm-deal-close" type="date" value={form.closeDate} onChange={set("closeDate")} />
      </div>
      <div className="space-y-1 sm:col-span-2">
        <Label htmlFor="crm-deal-company">Empresa</Label>
        <Input id="crm-deal-company" value={form.companyName} onChange={set("companyName")} />
      </div>
      <div className="space-y-1 sm:col-span-2">
        <Label htmlFor="crm-deal-comments">Comentário</Label>
        <Textarea id="crm-deal-comments" value={form.comments} onChange={set("comments")} rows={3} />
      </div>
      {!isCreate && form.id && (
        <p className="text-xs text-muted-foreground sm:col-span-2">Negócio {form.id}</p>
      )}
    </div>
  );
}

/** Cria/edita um negócio no CRM nativo. `deal` presente = edição; ausente = criação. */
export function CrmDealDialog({ open, deal, onOpenChange }: {
  open: boolean;
  deal?: CrmDeal | null;
  onOpenChange: (open: boolean) => void;
}) {
  const mode: CrmDealMode = deal ? "edit" : "create";
  const { create, update } = useCrmDeals();
  const [form, setForm] = useState<CrmDealFormState>(EMPTY_CRM_DEAL_FORM);
  const [error, setError] = useState<string | null>(null);
  const isSaving = create.isPending || update.isPending;
  const set: FieldSetter = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  useEffect(() => {
    if (!open) return;
    setError(null);
    setForm(deal ? dealToForm(deal) : EMPTY_CRM_DEAL_FORM);
  }, [open, deal]);

  const handleOpenChange = (next: boolean) => {
    if (isSaving) return;
    onOpenChange(next);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const { payload, error: validationError } = buildCrmDealPayload(mode, form);
    if (!payload) {
      setError(validationError ?? "Dados inválidos.");
      return;
    }
    setError(null);
    const onSuccess = () => onOpenChange(false);
    if (deal) update.mutate({ id: deal.id, payload }, { onSuccess });
    else create.mutate(payload, { onSuccess });
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={submit} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle>{deal ? "Editar negócio do CRM" : "Novo negócio no CRM"}</DialogTitle>
            <DialogDescription>
              {deal
                ? "Alterações aqui não voltam para o orçamento de origem."
                : "Negócio avulso, sem orçamento de origem. Use o botão Sincronizar com CRM no orçamento para vinculá-lo."}
            </DialogDescription>
          </DialogHeader>
          <DealFields mode={mode} form={form} set={set} />
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)} disabled={isSaving}>Cancelar</Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {deal ? "Salvar alterações" : "Criar negócio"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}