/**
 * RamosSegmentosManager — manutenção da taxonomia de público (ramos e segmentos)
 * que alimenta o filtro "Ramos/Segmentos" do catálogo.
 */
import { RamoDialog } from "./RamoDialog";
import { SegmentoDialog } from "./SegmentoDialog";
import { DeleteConfirmDialog, RamosGrid, RamosToolbar, TaxonomiaEmpty, TaxonomiaSkeleton } from "./parts";
import { useRamoMutations, useSegmentoMutations } from "./mutations";
import { useRamosSegmentosManager } from "./useRamosSegmentosManager";
import { useTaxonomiaController } from "./useTaxonomiaController";

export function RamosSegmentosManager() {
  const manager = useRamosSegmentosManager();
  const ramoMutations = useRamoMutations();
  const segmentoMutations = useSegmentoMutations();
  const controller = useTaxonomiaController(manager, ramoMutations, segmentoMutations);

  if (manager.isLoading) return <TaxonomiaSkeleton />;

  return (
    <div className="space-y-4">
      <RamosToolbar
        search={manager.search}
        onSearch={manager.setSearch}
        onNewRamo={manager.openNewRamo}
        totalRamos={manager.totalRamos}
        totalSegmentos={manager.totalSegmentos}
      />
      {manager.visiveis.length === 0 ? (
        <TaxonomiaEmpty totalRamos={manager.totalRamos} onNewRamo={manager.openNewRamo} />
      ) : (
        <RamosGrid itens={manager.visiveis} handlers={controller.handlers} />
      )}
      <RamoDialog
        open={manager.ramoDialog.open}
        onOpenChange={manager.closeRamoDialog}
        ramo={manager.ramoDialog.ramo}
        submitting={ramoMutations.submitting}
        onSubmit={controller.salvarRamo}
      />
      <SegmentoDialog
        open={manager.segmentoDialog.open}
        onOpenChange={manager.closeSegmentoDialog}
        ramoNome={manager.ramoNome(manager.segmentoDialog.ramoId)}
        segmento={manager.segmentoDialog.segmento}
        submitting={segmentoMutations.submitting}
        onSubmit={controller.salvarSegmento}
      />
      <DeleteConfirmDialog
        pending={controller.pendingDelete}
        onCancel={() => controller.setPendingDelete(null)}
        onConfirm={controller.confirmarExclusao}
      />
    </div>
  );
}

export default RamosSegmentosManager;
