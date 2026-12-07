/**
 * Controller da tela de taxonomia: liga o estado de diálogos às mutations,
 * para o container ficar só com o layout.
 */
import { useState } from "react";
import type { useRamosSegmentosManager } from "./useRamosSegmentosManager";
import type { useRamoMutations, useSegmentoMutations } from "./mutations";
import type { PendingDelete, RamoFormValues, SegmentoFormValues } from "./types";

type Manager = ReturnType<typeof useRamosSegmentosManager>;
type RamoMutations = ReturnType<typeof useRamoMutations>;
type SegmentoMutations = ReturnType<typeof useSegmentoMutations>;

export function useTaxonomiaController(
  m: Manager,
  ramoMutations: RamoMutations,
  segmentoMutations: SegmentoMutations
) {
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);

  const salvarRamo = async (values: RamoFormValues) => {
    if (await ramoMutations.salvar(values, m.ramoDialog.ramo)) m.closeRamoDialog(false);
  };

  const salvarSegmento = async (values: SegmentoFormValues) => {
    const saved = await segmentoMutations.salvar(values, m.segmentoDialog.ramoId, m.segmentoDialog.segmento);
    if (saved) m.closeSegmentoDialog(false);
  };

  const confirmarExclusao = () => {
    if (!pendingDelete) return;
    if (pendingDelete.tipo === "ramo") ramoMutations.excluir(pendingDelete.id);
    else segmentoMutations.excluir(pendingDelete.id);
    setPendingDelete(null);
  };

  const handlers = {
    onEditRamo: m.openEditRamo,
    onDeleteRamo: (ramo: Parameters<Manager["openEditRamo"]>[0]) =>
      setPendingDelete({ tipo: "ramo" as const, id: ramo.id, nome: ramo.nome }),
    onToggleRamo: ramoMutations.alternarAtivo,
    onNewSegmento: m.openNewSegmento,
    onEditSegmento: m.openEditSegmento,
    onDeleteSegmento: (segmento: Parameters<Manager["openEditSegmento"]>[1]) =>
      setPendingDelete({ tipo: "segmento" as const, id: segmento.id, nome: segmento.nome }),
    onToggleSegmento: segmentoMutations.alternarAtivo,
  };

  return { pendingDelete, setPendingDelete, salvarRamo, salvarSegmento, confirmarExclusao, handlers };
}
