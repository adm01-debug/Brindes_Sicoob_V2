/**
 * RamoCard — um ramo de atividade com seus segmentos e ações de manutenção.
 */
import { Building2, Pencil, Plus, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { RamoAtividade, RamoAtividadeFilho } from "@/types/ramo-atividade";

interface Props {
  ramo: RamoAtividade;
  segmentos: RamoAtividadeFilho[];
  onEditRamo: () => void;
  onDeleteRamo: () => void;
  onToggleRamo: () => void;
  onNewSegmento: () => void;
  onEditSegmento: (segmento: RamoAtividadeFilho) => void;
  onDeleteSegmento: (segmento: RamoAtividadeFilho) => void;
  onToggleSegmento: (segmento: RamoAtividadeFilho) => void;
}

function RamoHeader({ ramo, segmentos, onEditRamo, onDeleteRamo, onToggleRamo, onNewSegmento }: Omit<Props, "onEditSegmento" | "onDeleteSegmento" | "onToggleSegmento">) {
  return (
    <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 pb-3">
      <div className="flex items-start gap-3 min-w-0">
        <span
          className="mt-1 h-4 w-4 rounded-full ring-2 ring-offset-1 ring-offset-background ring-border/60 flex-shrink-0"
          style={{ backgroundColor: ramo.cor || "#0f172a" }}
        />
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-medium truncate">{ramo.nome}</h3>
            <Badge variant={ramo.ativo ? "secondary" : "outline"} className="text-[10px]">
              {ramo.ativo ? "Ativo" : "Inativo"}
            </Badge>
            <Badge variant="outline" className="text-[10px]">
              {segmentos.length} segmento{segmentos.length === 1 ? "" : "s"}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground truncate">
            <code>{ramo.slug}</code>
            {ramo.descricao ? ` · ${ramo.descricao}` : ""}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-1 flex-shrink-0">
        <Switch checked={ramo.ativo} onCheckedChange={onToggleRamo} aria-label={`Ativar ramo ${ramo.nome}`} />
        <Button variant="ghost" size="icon" onClick={onNewSegmento} aria-label={`Novo segmento em ${ramo.nome}`}>
          <Plus className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" onClick={onEditRamo} aria-label={`Editar ramo ${ramo.nome}`}>
          <Pencil className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" onClick={onDeleteRamo} aria-label={`Excluir ramo ${ramo.nome}`}>
          <Trash2 className="h-4 w-4 text-destructive" />
        </Button>
      </div>
    </CardHeader>
  );
}

function SegmentoRow({ segmento, ramoCor, onEdit, onDelete, onToggle }: {
  segmento: RamoAtividadeFilho;
  ramoCor: string | null;
  onEdit: () => void;
  onDelete: () => void;
  onToggle: () => void;
}) {
  return (
    <div className={cn("flex items-center gap-2 rounded-md px-2.5 py-1.5", segmento.ativo ? "bg-muted/40" : "bg-muted/10 opacity-70")}>
      {ramoCor && <span className="h-1.5 w-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: ramoCor }} />}
      <span className="text-sm truncate flex-1">{segmento.nome}</span>
      <code className="text-[11px] text-muted-foreground hidden sm:inline">{segmento.slug}</code>
      {!segmento.ativo && <Badge variant="outline" className="text-[10px]">Inativo</Badge>}
      <Switch checked={segmento.ativo} onCheckedChange={onToggle} aria-label={`Ativar segmento ${segmento.nome}`} />
      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onEdit} aria-label={`Editar segmento ${segmento.nome}`}>
        <Pencil className="h-3.5 w-3.5" />
      </Button>
      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onDelete} aria-label={`Excluir segmento ${segmento.nome}`}>
        <Trash2 className="h-3.5 w-3.5 text-destructive" />
      </Button>
    </div>
  );
}

export function RamoCard(props: Props) {
  const { ramo, segmentos } = props;
  return (
    <Card className="overflow-hidden">
      <RamoHeader {...props} />
      <CardContent className="space-y-1 pt-0">
        {segmentos.length === 0 ? (
          <p className="flex items-center gap-2 px-2.5 py-2 text-xs text-muted-foreground">
            <Building2 className="h-3.5 w-3.5" />
            Nenhum segmento neste ramo.
          </p>
        ) : (
          segmentos.map((segmento) => (
            <SegmentoRow
              key={segmento.id}
              segmento={segmento}
              ramoCor={ramo.cor}
              onEdit={() => props.onEditSegmento(segmento)}
              onDelete={() => props.onDeleteSegmento(segmento)}
              onToggle={() => props.onToggleSegmento(segmento)}
            />
          ))
        )}
      </CardContent>
    </Card>
  );
}

export default RamoCard;
