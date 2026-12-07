import { useMemo, useState } from "react";
import { useRamosAtividade } from "@/hooks/useRamoAtividade";
import { useSegmentos } from "@/hooks/useRamoAtividadeFilho";
import type { RamoAtividade, RamoAtividadeFilho } from "@/types/ramo-atividade";
import type { RamoComSegmentos } from "./types";

export interface RamoDialogState {
  open: boolean;
  ramo: RamoAtividade | null;
}

export interface SegmentoDialogState {
  open: boolean;
  ramoId: string;
  segmento: RamoAtividadeFilho | null;
}

const MATCH = (text: string, q: string) => text.toLowerCase().includes(q);

export function agruparSegmentosPorRamo(
  ramos: RamoAtividade[],
  segmentos: RamoAtividadeFilho[]
): RamoComSegmentos[] {
  const porRamo = new Map<string, RamoAtividadeFilho[]>();
  for (const segmento of segmentos) {
    const atual = porRamo.get(segmento.ramo_atividade_id) ?? [];
    atual.push(segmento);
    porRamo.set(segmento.ramo_atividade_id, atual);
  }
  return ramos.map((ramo) => ({
    ramo,
    segmentos: (porRamo.get(ramo.id) ?? []).slice().sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0)),
  }));
}

export function filtrarRamos(itens: RamoComSegmentos[], termo: string): RamoComSegmentos[] {
  const q = termo.trim().toLowerCase();
  if (!q) return itens;
  return itens.filter(
    ({ ramo, segmentos }) => MATCH(`${ramo.nome} ${ramo.slug}`, q) || segmentos.some((s) => MATCH(`${s.nome} ${s.slug}`, q))
  );
}

export function useRamosSegmentosManager() {
  const ramosQuery = useRamosAtividade(false);
  const segmentosQuery = useSegmentos(false);
  const [search, setSearch] = useState("");
  const [ramoDialog, setRamoDialog] = useState<RamoDialogState>({ open: false, ramo: null });
  const [segmentoDialog, setSegmentoDialog] = useState<SegmentoDialogState>({ open: false, ramoId: "", segmento: null });

  const agrupados = useMemo(
    () => agruparSegmentosPorRamo(ramosQuery.data ?? [], segmentosQuery.data ?? []),
    [ramosQuery.data, segmentosQuery.data]
  );
  const visiveis = useMemo(() => filtrarRamos(agrupados, search), [agrupados, search]);

  const openNewRamo = () => setRamoDialog({ open: true, ramo: null });
  const openEditRamo = (ramo: RamoAtividade) => setRamoDialog({ open: true, ramo });
  const closeRamoDialog = (open: boolean) => setRamoDialog((prev) => ({ ...prev, open }));
  const openNewSegmento = (ramoId: string) => setSegmentoDialog({ open: true, ramoId, segmento: null });
  const openEditSegmento = (ramoId: string, segmento: RamoAtividadeFilho) =>
    setSegmentoDialog({ open: true, ramoId, segmento });
  const closeSegmentoDialog = (open: boolean) => setSegmentoDialog((prev) => ({ ...prev, open }));

  return {
    agrupados,
    visiveis,
    search,
    setSearch,
    isLoading: ramosQuery.isLoading || segmentosQuery.isLoading,
    error: ramosQuery.error ?? segmentosQuery.error,
    totalRamos: agrupados.length,
    totalSegmentos: segmentosQuery.data?.length ?? 0,
    ramoDialog,
    openNewRamo,
    openEditRamo,
    closeRamoDialog,
    segmentoDialog,
    openNewSegmento,
    openEditSegmento,
    closeSegmentoDialog,
    ramoNome: (ramoId: string) => agrupados.find((r) => r.ramo.id === ramoId)?.ramo.nome ?? "",
  };
}
