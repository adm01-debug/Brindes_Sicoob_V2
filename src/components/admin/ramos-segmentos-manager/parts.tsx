/**
 * Peças de layout do RamosSegmentosManager — mantidas fora do container para
 * cada função caber no limite de linhas do lint.
 */
import { Network, Plus, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { RamoCard } from "./RamoCard";
import type { RamoAtividade, RamoAtividadeFilho } from "@/types/ramo-atividade";
import type { PendingDelete, RamoComSegmentos } from "./types";

export interface RamoCardHandlers {
  onEditRamo: (ramo: RamoAtividade) => void;
  onDeleteRamo: (ramo: RamoAtividade) => void;
  onToggleRamo: (ramo: RamoAtividade) => void;
  onNewSegmento: (ramoId: string) => void;
  onEditSegmento: (ramoId: string, segmento: RamoAtividadeFilho) => void;
  onDeleteSegmento: (segmento: RamoAtividadeFilho) => void;
  onToggleSegmento: (segmento: RamoAtividadeFilho) => void;
}

export function RamosToolbar({ search, onSearch, onNewRamo, totalRamos, totalSegmentos }: {
  search: string;
  onSearch: (value: string) => void;
  onNewRamo: () => void;
  totalRamos: number;
  totalSegmentos: number;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="relative w-full sm:w-72">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder="Buscar ramo ou segmento"
          className="pl-8"
          aria-label="Buscar ramo ou segmento"
        />
      </div>
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground">
          {totalRamos} ramo{totalRamos === 1 ? "" : "s"} · {totalSegmentos} segmento{totalSegmentos === 1 ? "" : "s"}
        </span>
        <Button size="sm" onClick={onNewRamo}>
          <Plus className="mr-2 h-4 w-4" />
          Novo ramo
        </Button>
      </div>
    </div>
  );
}

export function TaxonomiaSkeleton() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-10 w-full max-w-md" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}

export function TaxonomiaEmpty({ totalRamos, onNewRamo }: { totalRamos: number; onNewRamo: () => void }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed py-12 text-center">
      <Network className="h-8 w-8 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">
        {totalRamos === 0 ? "Nenhum ramo cadastrado ainda." : "Nenhum ramo corresponde à busca."}
      </p>
      {totalRamos === 0 && (
        <Button size="sm" variant="outline" onClick={onNewRamo}>
          <Plus className="mr-2 h-4 w-4" />
          Criar o primeiro ramo
        </Button>
      )}
    </div>
  );
}

export function RamosGrid({ itens, handlers }: { itens: RamoComSegmentos[]; handlers: RamoCardHandlers }) {
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {itens.map(({ ramo, segmentos }) => (
        <RamoCard
          key={ramo.id}
          ramo={ramo}
          segmentos={segmentos}
          onEditRamo={() => handlers.onEditRamo(ramo)}
          onDeleteRamo={() => handlers.onDeleteRamo(ramo)}
          onToggleRamo={() => handlers.onToggleRamo(ramo)}
          onNewSegmento={() => handlers.onNewSegmento(ramo.id)}
          onEditSegmento={(segmento) => handlers.onEditSegmento(ramo.id, segmento)}
          onDeleteSegmento={handlers.onDeleteSegmento}
          onToggleSegmento={handlers.onToggleSegmento}
        />
      ))}
    </div>
  );
}

export function DeleteConfirmDialog({ pending, onCancel, onConfirm }: {
  pending: PendingDelete | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={!!pending} onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir {pending?.tipo === "ramo" ? "ramo" : "segmento"}?</AlertDialogTitle>
          <AlertDialogDescription>
            “{pending?.nome}” será removido da taxonomia. Produtos ligados a ele perdem a classificação e o
            filtro deixa de exibir a opção.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={onConfirm}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            Excluir
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
