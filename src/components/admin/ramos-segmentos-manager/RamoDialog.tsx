/**
 * RamoDialog — cria/edita um ramo de atividade (categoria pai da taxonomia).
 */
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { toRamoSlug } from "@/lib/admin/ramos-slug";
import type { RamoAtividade } from "@/types/ramo-atividade";
import { fromRamo, type RamoFormValues } from "./types";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ramo: RamoAtividade | null;
  submitting: boolean;
  onSubmit: (values: RamoFormValues) => void;
}

function RamoIdentityFields({ values, onChange }: { values: RamoFormValues; onChange: (v: RamoFormValues) => void }) {
  const slug = toRamoSlug(values.nome);
  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor="ramo-nome">Nome</Label>
        <Input
          id="ramo-nome"
          value={values.nome}
          onChange={(e) => onChange({ ...values, nome: e.target.value })}
          placeholder="Ex.: Indústria"
          autoFocus
        />
        <p className="text-xs text-muted-foreground">
          Slug usado no filtro: <code>{slug || "—"}</code>
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="ramo-descricao">Descrição</Label>
        <Textarea
          id="ramo-descricao"
          value={values.descricao}
          onChange={(e) => onChange({ ...values, descricao: e.target.value })}
          rows={2}
          placeholder="Para que serve este ramo"
        />
      </div>
    </>
  );
}

function RamoPresentationFields({ values, onChange }: { values: RamoFormValues; onChange: (v: RamoFormValues) => void }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="ramo-icone">Ícone (lucide)</Label>
          <Input
            id="ramo-icone"
            value={values.icone}
            onChange={(e) => onChange({ ...values, icone: e.target.value })}
            placeholder="building-2"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ramo-cor">Cor</Label>
          <div className="flex items-center gap-2">
            <Input
              id="ramo-cor"
              type="color"
              value={values.cor}
              onChange={(e) => onChange({ ...values, cor: e.target.value })}
              className="h-9 w-14 p-1"
            />
            <Input value={values.cor} onChange={(e) => onChange({ ...values, cor: e.target.value })} />
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="ramo-ordem">Ordem</Label>
          <Input
            id="ramo-ordem"
            type="number"
            min={0}
            value={values.ordem}
            onChange={(e) => onChange({ ...values, ordem: e.target.value })}
          />
        </div>
        <div className="flex items-end gap-2 pb-1">
          <Switch
            id="ramo-ativo"
            checked={values.ativo}
            onCheckedChange={(ativo) => onChange({ ...values, ativo })}
          />
          <Label htmlFor="ramo-ativo">{values.ativo ? "Ativo" : "Inativo"}</Label>
        </div>
      </div>
    </>
  );
}

export function RamoDialog({ open, onOpenChange, ramo, submitting, onSubmit }: Props) {
  const [values, setValues] = useState<RamoFormValues>(() => fromRamo(ramo));

  useEffect(() => {
    if (open) setValues(fromRamo(ramo));
  }, [open, ramo]);

  const canSubmit = toRamoSlug(values.nome).length > 0 && !submitting;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{ramo ? "Editar ramo" : "Novo ramo"}</DialogTitle>
          <DialogDescription>
            O ramo agrupa segmentos e alimenta o filtro de público do catálogo.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <RamoIdentityFields values={values} onChange={setValues} />
          <RamoPresentationFields values={values} onChange={setValues} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancelar
          </Button>
          <Button onClick={() => onSubmit(values)} disabled={!canSubmit}>
            {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default RamoDialog;
