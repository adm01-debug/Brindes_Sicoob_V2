import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createBitrixDeal, updateBitrixDeal } from "@/services/bitrixSyncService";
import { buildDealInput, EMPTY_DEAL_FORM, type BitrixDealMode, type DealFormState } from "./bitrixDealForm";

type FieldSetter = (key: keyof DealFormState) => (event: { target: { value: string } }) => void;

function DealFields({ isCreate, form, set }: { isCreate: boolean; form: DealFormState; set: FieldSetter }) {
  return (
      <div className="grid gap-3 sm:grid-cols-2">
      {!isCreate && (
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="bx-deal-id">ID do negócio no Bitrix24</Label>
          <Input id="bx-deal-id" value={form.id} onChange={set("id")} inputMode="numeric" />
        </div>
      )}
      <div className="space-y-1 sm:col-span-2">
        <Label htmlFor="bx-deal-title">Título{isCreate ? "" : " (opcional)"}</Label>
        <Input id="bx-deal-title" value={form.title} onChange={set("title")} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="bx-deal-value">Valor</Label>
        <Input id="bx-deal-value" value={form.value} onChange={set("value")} inputMode="decimal" placeholder="0,00" />
      </div>
      <div className="space-y-1">
        <Label htmlFor="bx-deal-currency">Moeda</Label>
        <Input id="bx-deal-currency" value={form.currency} onChange={set("currency")} maxLength={3} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="bx-deal-stage">Etapa (ID)</Label>
        <Input id="bx-deal-stage" value={form.stage} onChange={set("stage")} placeholder="NEW" />
      </div>
      <div className="space-y-1">
        <Label htmlFor="bx-deal-close">Previsão de fechamento</Label>
        <Input id="bx-deal-close" type="date" value={form.closeDate} onChange={set("closeDate")} />
      </div>
      <div className="space-y-1 sm:col-span-2">
        <Label htmlFor="bx-deal-company">ID da empresa no Bitrix24</Label>
        <Input id="bx-deal-company" value={form.companyId} onChange={set("companyId")} inputMode="numeric" />
      </div>
      <div className="space-y-1 sm:col-span-2">
        <Label htmlFor="bx-deal-comments">Comentário</Label>
        <Textarea id="bx-deal-comments" value={form.comments} onChange={set("comments")} rows={3} />
      </div>
    </div>
  );
}

function useDealForm(mode: BitrixDealMode, onOpenChange: (open: boolean) => void) {
  const [form, setForm] = useState<DealFormState>(EMPTY_DEAL_FORM);
  const [isSaving, setIsSaving] = useState(false);
  const set: FieldSetter = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const handleOpenChange = (next: boolean) => {
    if (isSaving) return;
    if (!next) setForm(EMPTY_DEAL_FORM);
    onOpenChange(next);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const { input, error } = buildDealInput(mode, form);
    if (!input) {
      toast.error(error ?? "Dados inválidos.");
      return;
    }
    setIsSaving(true);
    try {
      const result = mode === "create" ? await createBitrixDeal(input) : await updateBitrixDeal(input);
      const espelho = result.mirrored ? "" : " (o espelho local será corrigido na próxima sincronização)";
      toast.success(`Negócio ${result.id} ${mode === "create" ? "criado" : "atualizado"} no Bitrix24${espelho}.`);
      setForm(EMPTY_DEAL_FORM);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao falar com o Bitrix24.");
    } finally {
      setIsSaving(false);
    }
  };
  return { form, set, isSaving, handleOpenChange, submit };
}

/** EDG-10 — cria ou atualiza um negócio no Bitrix24 (e no espelho local) pela edge bitrix-sync. */
export function BitrixDealDialog({ mode, open, onOpenChange }: {
  mode: BitrixDealMode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { form, set, isSaving, handleOpenChange, submit } = useDealForm(mode, onOpenChange);
  const isCreate = mode === "create";
  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={(event) => void submit(event)} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{isCreate ? "Novo negócio no Bitrix24" : "Atualizar negócio no Bitrix24"}</DialogTitle>
            <DialogDescription>
              {isCreate
                ? "Cria o negócio no portal do Bitrix24 e já grava a cópia local."
                : "Altera só os campos preenchidos; os vazios ficam como estão."}
            </DialogDescription>
          </DialogHeader>
          <DealFields isCreate={isCreate} form={form} set={set} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)} disabled={isSaving}>Cancelar</Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isCreate ? "Criar negócio" : "Atualizar negócio"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
