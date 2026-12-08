/**
 * SegmentoDialog — cria/edita um segmento (categoria filha) dentro de um ramo.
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
import type { RamoAtividadeFilho } from "@/types/ramo-atividade";
import { fromSegmento, type SegmentoFormValues } from "./types";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ramoNome: string;
  segmento: RamoAtividadeFilho | null;
  submitting: boolean;
  onSubmit: (values: SegmentoFormValues) => void;
}

function SegmentoFormFields({ values, onChange }: { values: SegmentoFormValues; onChange: (v: SegmentoFormValues) => void }) {
  const slug = toRamoSlug(values.nome);
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="segmento-nome">Nome</Label>
        <Input
          id="segmento-nome"
          value={values.nome}
          onChange={(e) => onChange({ ...values, nome: e.target.value })}
          placeholder="Ex.: Metalurgia"
          autoFocus
        />
        <p className="text-xs text-muted-foreground">
          Slug usado no filtro: <code>{slug || "—"}</code>
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="segmento-descricao">Descrição</Label>
        <Textarea
          id="segmento-descricao"
          value={values.descricao}
          onChange={(e) => onChange({ ...values, descricao: e.target.value })}
          rows={2}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="segmento-ordem">Ordem</Label>
          <Input
            id="segmento-ordem"
            type="number"
            min={0}
            value={values.ordem}
            onChange={(e) => onChange({ ...values, ordem: e.target.value })}
          />
        </div>
        <div className="flex items-end gap-2 pb-1">
          <Switch
            id="segmento-ativo"
            checked={values.ativo}
            onCheckedChange={(ativo) => onChange({ ...values, ativo })}
          />
          <Label htmlFor="segmento-ativo">{values.ativo ? "Ativo" : "Inativo"}</Label>
        </div>
      </div>
    </div>
  );
}

export function SegmentoDialog({ open, onOpenChange, ramoNome, segmento, submitting, onSubmit }: Props) {
  const [values, setValues] = useState<SegmentoFormValues>(() => fromSegmento(segmento));

  useEffect(() => {
    if (open) setValues(fromSegmento(segmento));
  }, [open, segmento]);

  const canSubmit = toRamoSlug(values.nome).length > 0 && !submitting;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{segmento ? "Editar segmento" : "Novo segmento"}</DialogTitle>
          <DialogDescription>Segmento dentro de “{ramoNome}”.</DialogDescription>
        </DialogHeader>
        <SegmentoFormFields values={values} onChange={setValues} />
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

export default SegmentoDialog;
