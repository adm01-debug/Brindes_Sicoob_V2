import { Suspense } from "react";
import { Link, useSearchParams } from "react-router-dom";
// import { MainLayout } from "@/components/layout/MainLayout";
import { PageSEO } from "@/components/seo/PageSEO";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Package, Palette, FolderOpen, Truck, Network, Plus, Lock, Database } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { lazyWithRetry } from "@/lib/lazyWithRetry";

const ProductsManager = lazyWithRetry(() =>
  import("@/components/admin/ProductsManager").then(m => ({ default: m.ProductsManager }))
);
const LocalProductsManager = lazyWithRetry(() =>
  import("@/components/admin/LocalProductsManager").then(m => ({ default: m.LocalProductsManager }))
);
const SuppliersManager = lazyWithRetry(() =>
  import("@/components/admin/suppliers-manager").then(m => ({ default: m.SuppliersManager }))
);
const EngravingRegistrationContent = lazyWithRetry(() =>
  import("@/pages/EngravingRegistrationPage").then(m => ({ default: m.EngravingRegistrationContent }))
);
const RamosSegmentosManager = lazyWithRetry(() =>
  import("@/components/admin/ramos-segmentos-manager").then(m => ({ default: m.RamosSegmentosManager }))
);

function TabFallback() {
  return (
    <div className="space-y-4 p-4">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

const VALID_TABS = ["products", "base-local", "suppliers", "personalizacao", "ramos"] as const;

export default function AdminCadastrosPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const activeTab = (VALID_TABS as readonly string[]).includes(tabParam ?? '') ? tabParam! : "products";

  const handleTabChange = (value: string) => {
    setSearchParams({ tab: value }, { replace: true });
  };

  return (
    <>
      <PageSEO title="Cadastros" description="Consulte o catálogo e configure técnicas de personalização." path="/admin/cadastros" noIndex />
      <div className="w-full max-w-[1920px] mx-auto px-3 sm:px-4 lg:px-6 xl:px-8 py-3 sm:py-4 space-y-3 sm:space-y-4 pb-24 md:pb-6 animate-fade-in">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-primary/10">
              <FolderOpen className="h-8 w-8 text-primary" />
            </div>
            <div>
              <h1 className="font-display text-3xl font-bold tracking-tight">Cadastros</h1>
              <p className="text-muted-foreground">Consulte produtos e fornecedores do catálogo mestre e configure a personalização</p>
            </div>
          </div>
          {activeTab === "products" && (
            <div className="flex items-center gap-2">
              <span
                className="text-xs text-muted-foreground inline-flex items-center gap-1"
                title="O catálogo é mantido no Promo Gifts V4; alterações entram por sincronização."
              >
                <Lock className="h-3.5 w-3.5" />
                Somente leitura (sincronizado)
              </span>
              <Button asChild className="gap-2" title="Abre a ficha para consulta, exportação e duplicação para orçamento — não salva no catálogo.">
                <Link to="/admin/cadastros/produtos/novo">
                  <Plus className="h-4 w-4" />
                  Abrir ficha de produto
                </Link>
              </Button>
            </div>
          )}
        </div>

        <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-4">
          <TabsList>
            <TabsTrigger value="products" className="gap-2">
              <Package className="h-4 w-4" />
              Produtos
            </TabsTrigger>
            <TabsTrigger value="base-local" className="gap-2">
              <Database className="h-4 w-4" />
              Base local
            </TabsTrigger>
            <TabsTrigger value="suppliers" className="gap-2">
              <Truck className="h-4 w-4" />
              Fornecedores
            </TabsTrigger>
            <TabsTrigger value="personalizacao" className="gap-2">
              <Palette className="h-4 w-4" />
              Personalização
            </TabsTrigger>
            <TabsTrigger value="ramos" className="gap-2">
              <Network className="h-4 w-4" />
              Ramos e segmentos
            </TabsTrigger>
          </TabsList>

          <TabsContent value="products">
            <Suspense fallback={<TabFallback />}>
              <ProductsManager />
            </Suspense>
          </TabsContent>

          <TabsContent value="base-local">
            <Suspense fallback={<TabFallback />}>
              <LocalProductsManager />
            </Suspense>
          </TabsContent>

          <TabsContent value="suppliers">
            <Suspense fallback={<TabFallback />}>
              <SuppliersManager readOnly />
            </Suspense>
          </TabsContent>

          <TabsContent value="personalizacao">
            <Suspense fallback={<TabFallback />}>
              <EngravingRegistrationContent />
            </Suspense>
          </TabsContent>

          <TabsContent value="ramos">
            <Suspense fallback={<TabFallback />}>
              <RamosSegmentosManager />
            </Suspense>
          </TabsContent>
        </Tabs>
      </div>
    </>
  );
}
