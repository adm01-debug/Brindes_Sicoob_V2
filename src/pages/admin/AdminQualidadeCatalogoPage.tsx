import { CatalogQualityDashboard } from "@/components/admin/CatalogQualityDashboard";
import { PageSEO } from "@/components/seo/PageSEO";

export default function AdminQualidadeCatalogoPage() {
  return (
    <>
      <PageSEO
        title="Qualidade do catálogo"
        description="Saúde do catálogo: produtos sem foto, sem categoria, sem descrição e SKUs duplicados."
      />
      <div className="container mx-auto max-w-6xl space-y-4 p-4 md:p-6">
        <div>
          <h1 className="font-display text-2xl font-bold">Qualidade do catálogo</h1>
          <p className="text-sm text-muted-foreground">
            Contagens tiradas da varredura real do catálogo — nada de estimativa.
          </p>
        </div>
        <CatalogQualityDashboard />
      </div>
    </>
  );
}