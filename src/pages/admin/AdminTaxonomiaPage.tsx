/**
 * FE-194: manutenção da taxonomia de público (ramos e segmentos) que alimenta o
 * filtro "Ramos/Segmentos" do catálogo. O gerenciador estava pronto em
 * `src/components/admin/ramos-segmentos-manager/` desde a auditoria, mas sem
 * nenhuma rota que o abrisse — a taxonomia só mudava por banco.
 */
import { PageSEO } from "@/components/seo/PageSEO";
import { RamosSegmentosManager } from "@/components/admin/ramos-segmentos-manager";

export default function AdminTaxonomiaPage() {
  return (
    <div className="space-y-6">
      <PageSEO
        title="Ramos e segmentos"
        description="Taxonomia de público que alimenta o filtro Ramos/Segmentos do catálogo."
      />
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Ramos e segmentos</h1>
        <p className="text-sm text-muted-foreground">
          A taxonomia de público que alimenta o filtro Ramos/Segmentos do catálogo.
        </p>
      </div>
      <RamosSegmentosManager />
    </div>
  );
}
