/**
 * ProductRegistrationPage — cadastro de produtos do catalogo mestre.
 *
 * Tres modos: formulario rapido, formulario completo (todas as secoes do catalogo) e
 * importacao em massa. O modo completo envia o payload integral para o banco externo.
 */
import { useCallback, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ProductRegistrationForm } from "@/components/product-registration/ProductRegistrationForm";
import { BulkImportPanel } from "@/components/product-registration/BulkImportPanel";
import { ProductFormFullscreen } from "@/components/admin/products/ProductFormFullscreen";
import type { ProductFormData as AdminProductFormData } from "@/components/admin/products/ProductFormSchema";
import { useProductRegistration, type ProductFormData as HookProductFormData } from "@/hooks/useProductRegistration";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { CATALOG_MASTER_READ_ONLY, CATALOG_READ_ONLY_MESSAGE } from "@/lib/external-db/bridge";
import { toast } from "sonner";
import { PageSEO } from "@/components/seo/PageSEO";
import { Package, Upload, Layers, Lock } from "lucide-react";

const RETURN_PATH = "/admin/cadastros?tab=products";

/**
 * PLC-47 / ADM-01: as tres abas desta tela gravam no catalogo mestre, que e
 * somente leitura por contrato (`_shared/external-db-config.ts` mantem
 * `PERMISSIONS.products = ['select']`, aplicado em
 * `external-db-bridge/index.ts`). O usuario preenchia o formulario inteiro — ou
 * subia uma planilha — e so descobria no 403 do fim. `AdminProductFormPage.tsx`
 * ja declarava isso antes do clique; esta tela tinha ficado de fora.
 */
const CATALOG_READ_ONLY = CATALOG_MASTER_READ_ONLY;

function toQuickFormValues(data: AdminProductFormData, images: string[]): HookProductFormData {
  return {
    name: data.name,
    sku: data.sku,
    price: Number(data.sale_price) || 0,
    supplier_id: data.supplier_id,
    category_id: data.category_id,
    images: images.map((url, index) => ({
      url,
      alt_text: data.name,
      is_primary: index === 0,
      image_type: "main",
    })),
    colors: [],
    materials: [],
    description: data.description || undefined,
    short_description: data.short_description || undefined,
    cost_price: Number(data.cost_price) || undefined,
    brand: data.brand || undefined,
    weight_grams: Number(data.weight_g) || undefined,
    stock: Number(data.stock_quantity) || 0,
    lead_time_days: Number(data.lead_time_days) || undefined,
    is_active: data.is_active,
  };
}

export default function ProductRegistrationPage() {
  const navigate = useNavigate();
  const { createProduct, isSubmitting } = useProductRegistration();
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState(() => (searchParams.get("tab") === "bulk" ? "bulk" : "single"));

  const handleFullSubmit = useCallback(async (data: AdminProductFormData, images: string[]) => {
    if (CATALOG_READ_ONLY) {
      toast.error(CATALOG_READ_ONLY_MESSAGE);
      return;
    }
    // Payload integral do catalogo mestre: campos sem equivalente no form rapido
    // (NCM, packing, dimensoes da caixa, fiscal, SEO) seguem para o banco externo.
    // `video_url` nao tem coluna em products (o catalogo guarda `videos` jsonb), entao sai aqui.
    const { video_url: _videoUrl, ...catalogPayload } = data;
    const created = await createProduct(
      toQuickFormValues(data, images),
      catalogPayload as unknown as Record<string, unknown>,
    );
    if (created) navigate(RETURN_PATH);
  }, [createProduct, navigate]);

  return (
    <div className="container mx-auto max-w-5xl p-6 space-y-6">
      <PageSEO title="Cadastro de Produtos" description="Cadastro manual, catalogo completo ou importacao em massa." />
      <header className="space-y-1">
        <h1 className="font-display text-2xl font-semibold">Cadastro de Produtos</h1>
        <p className="text-sm text-muted-foreground">Cadastro manual, catalogo completo ou importacao em massa.</p>
      </header>

      {CATALOG_READ_ONLY && (
        <Alert data-testid="catalog-read-only-alert">
          <Lock className="h-4 w-4" />
          <AlertTitle>Catálogo somente leitura</AlertTitle>
          <AlertDescription>
            Os produtos deste catálogo são mantidos no Promo Gifts V4 e chegam aqui pela
            sincronização. O cadastro precisa ser feito lá: as abas Individual e Catálogo completo
            não gravam neste catálogo. A Importação em massa grava na base local, que aparece em
            Cadastros, aba Base local.
          </AlertDescription>
        </Alert>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="single">
            <Package className="h-4 w-4 mr-1" /> Individual
          </TabsTrigger>
          <TabsTrigger value="full">
            <Layers className="h-4 w-4 mr-1" /> Catalogo completo
          </TabsTrigger>
          <TabsTrigger value="bulk">
            <Upload className="h-4 w-4 mr-1" /> Importacao em massa
          </TabsTrigger>
        </TabsList>
        <TabsContent value="single" className="mt-4">
          <ProductRegistrationForm />
        </TabsContent>
        <TabsContent value="full" className="mt-4">
          <ProductFormFullscreen
            onSubmit={handleFullSubmit}
            onCancel={() => navigate(RETURN_PATH)}
            isSaving={isSubmitting}
            isEdit={false}
          />
        </TabsContent>
        <TabsContent value="bulk" className="mt-4">
          <BulkImportPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}
