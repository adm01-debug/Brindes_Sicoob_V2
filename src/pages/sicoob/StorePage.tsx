import { useMemo, useState } from "react";
import { ArrowRight, Check, Heart, Search, ShoppingCart, Sparkles, X } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { PageSEO } from "@/components/seo/PageSEO";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useSellerCartContext } from "@/contexts/SellerCartContext";
import { useProductsCatalog } from "@/hooks/useProductsLightweight";
import type { Product } from "@/types/product-catalog";
import { StoreHero } from "@/components/sicoob/store/StoreHero";
import { StoreOccasions, productMatchesOccasion, type OccasionId } from "@/components/sicoob/store/StoreOccasions";
import { StorePurchaseSteps } from "@/components/sicoob/store/StorePurchaseSteps";
import { cn } from "@/lib/utils";

const OCCASION_IDS: readonly OccasionId[] = ["boas-vindas", "eventos", "relacionamento", "sustentaveis"];

const BUDGETS = [
  { label: "Até R$ 25", min: 0, max: 25 },
  { label: "R$ 25 a R$ 50", min: 25, max: 50 },
  { label: "R$ 50 a R$ 100", min: 50, max: 100 },
  { label: "Acima de R$ 100", min: 100, max: Number.POSITIVE_INFINITY },
] as const;

const PAGE_SIZE = 24;

function formatBRL(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function availabilityLabel(product: Product): string {
  if (product.stock <= 0) return "Sob consulta";
  if (product.stock < 10) return "Últimas unidades";
  return "Disponibilidade imediata";
}

const NEW_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

function isNewArrival(product: Product): boolean {
  if (!product.created_at) return false;
  return Date.now() - new Date(product.created_at).getTime() < NEW_WINDOW_MS;
}

type Budget = (typeof BUDGETS)[number];

interface CatalogResultsProps {
  isLoading: boolean;
  error: Error | null;
  products: Product[];
  addedCount: number;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
  onAdd: (product: Product) => void;
  onClearBudget: () => void;
  showClearBudget: boolean;
}

function CatalogResults({
  isLoading, error, products, addedCount, hasNextPage, isFetchingNextPage,
  onLoadMore, onAdd, onClearBudget, showClearBudget,
}: CatalogResultsProps) {
  if (isLoading) return <CatalogSkeleton />;

  if (error) {
    return (
      <div className="mt-6 rounded-2xl border border-dashed border-[#E3B4B4] bg-white p-6 text-center">
        <p className="font-semibold text-[#8C2F2F]">Não foi possível carregar o catálogo</p>
        <p className="mt-1 text-sm text-[#4D6869]">{error.message}</p>
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="mt-6 rounded-2xl border border-dashed border-[#D6E4E2] bg-white p-10 text-center">
        <Sparkles className="mx-auto h-6 w-6 text-[#007A70]" />
        <p className="mt-3 font-semibold text-[#003641]">Nenhum produto encontrado</p>
        <p className="mt-1 text-sm text-[#4D6869]">Ajuste a busca ou remova o filtro de valor.</p>
        {showClearBudget && (
          <Button variant="outline" className="mt-4 rounded-full" onClick={onClearBudget}>Remover filtro</Button>
        )}
      </div>
    );
  }

  return (
    <>
      <div className="mt-4 grid grid-cols-1 gap-5 min-[430px]:grid-cols-2 xl:grid-cols-4">
        {products.map((product) => (
          <StoreProductCard key={product.id} product={product} onAdd={onAdd} />
        ))}
      </div>

      {hasNextPage && (
        <div className="mt-8 flex justify-center">
          <Button variant="outline" className="rounded-full" onClick={onLoadMore} disabled={isFetchingNextPage}>
            {isFetchingNextPage ? "Carregando…" : "Carregar mais produtos"}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      )}

      {addedCount > 0 && (
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 rounded-2xl bg-[#003641] px-6 py-5 text-white">
          <Check className="h-5 w-5" />
          <span className="text-sm font-semibold">{addedCount} produto(s) no orçamento</span>
          <Button asChild className="rounded-full bg-white text-[#003641] hover:bg-[#E3F5F2]">
            <Link to="/carrinhos">Seguir para o orçamento</Link>
          </Button>
        </div>
      )}
    </>
  );
}

function BudgetFilter({ active, onChange }: { active: Budget | null; onChange: (value: Budget | null) => void }) {
  return (
    <div className="mt-5 flex flex-wrap gap-2">
      {BUDGETS.map((budget) => {
        const isActive = active?.label === budget.label;
        return (
          <button
            key={budget.label}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(isActive ? null : budget)}
            className={cn(
              "inline-flex min-h-9 items-center gap-1 rounded-full border px-3 text-xs font-semibold transition",
              isActive
                ? "border-[#007A70] bg-[#E3F5F2] text-[#005E55]"
                : "border-[#D6E4E2] bg-white text-[#315657] hover:border-[#9BD4CE]",
            )}
          >
            {budget.label}
            {isActive && <X className="h-3.5 w-3.5" aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}

function CatalogSkeleton() {
  return (
    <div className="mt-4 grid grid-cols-1 gap-5 min-[430px]:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 8 }).map((_, index) => (
        <Skeleton key={index} className="h-[420px] rounded-2xl" />
      ))}
    </div>
  );
}

function StoreProductCard({ product, onAdd }: { product: Product; onAdd: (product: Product) => void }) {
  const [favorite, setFavorite] = useState(false);
  const isNew = isNewArrival(product);
  const minimum = product.minQuantity ?? 1;

  return (
    <article className="group overflow-hidden rounded-2xl border border-[#D8E6E4] bg-white shadow-[0_4px_18px_rgba(0,54,65,0.05)] transition hover:-translate-y-1 hover:border-[#9BD4CE] hover:shadow-[0_14px_32px_rgba(0,54,65,0.11)]">
      <div className="relative overflow-hidden bg-[#F6F4EE]">
        <Link to={`/produto/${product.id}`} aria-label={`Abrir ${product.name}`}>
          <img
            src={product.image_url}
            alt={product.name}
            loading="lazy"
            className="aspect-square w-full object-contain transition-transform duration-500 group-hover:scale-[1.025]"
          />
        </Link>
        {isNew && (
          <span className="absolute left-3 top-3 rounded-full bg-[#003641] px-2.5 py-1 text-[10px] font-bold text-white">Novo</span>
        )}
        <button
          type="button"
          onClick={() => setFavorite((current) => !current)}
          aria-label={`${favorite ? "Remover" : "Adicionar"} ${product.name} ${favorite ? "dos" : "aos"} favoritos`}
          aria-pressed={favorite}
          className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full border border-black/5 bg-white/90 text-[#315657] shadow-sm backdrop-blur transition hover:text-[#007A70]"
        >
          <Heart className={cn("h-4 w-4", favorite && "fill-[#007A70] text-[#007A70]")} />
        </button>
      </div>
      <div className="p-4">
        <p className="text-[11px] font-semibold text-[#006C63]">{availabilityLabel(product)}</p>
        <h3 className="mt-1.5 min-h-10 text-sm font-bold leading-snug text-[#003641]">{product.name}</h3>
        <p className="mt-1 line-clamp-2 min-h-9 text-xs leading-relaxed text-[#4D6869]">
          {product.brand ?? "Brinde personalizável"}
          {product.allowsPersonalization ? " · aceita personalização" : " · sem personalização"}
        </p>
        <div className="mt-3 flex items-end justify-between gap-2">
          <div>
            <p className="text-[10px] text-[#4D6869]">A partir de</p>
            <p className="text-xl font-bold tracking-tight text-[#003641]">
              {product.price > 0 ? formatBRL(product.price) : "Sob consulta"}
            </p>
            <p className="text-[10px] text-[#4D6869]">Mínimo: {minimum} unidades</p>
          </div>
          <span className="rounded-full bg-[#E3F5F2] px-2 py-1 text-[10px] font-semibold text-[#005E55]">{product.sku}</span>
        </div>
        <Button type="button" onClick={() => onAdd(product)} className="mt-4 h-11 w-full gap-2 rounded-full bg-[#003641] text-white hover:bg-[#002B34]">
          <ShoppingCart className="h-4 w-4" />
          Adicionar ao orçamento
        </Button>
      </div>
    </article>
  );
}

export default function StorePage() {
  const navigate = useNavigate();
  const { addToActiveCart } = useSellerCartContext();
  const [search, setSearch] = useState("");
  const [activeBudget, setActiveBudget] = useState<(typeof BUDGETS)[number] | null>(null);
  const [activeOccasion, setActiveOccasion] = useState<OccasionId | null>(null);
  const [added, setAdded] = useState<string[]>([]);

  const { data, isLoading, isFetchingNextPage, hasNextPage, fetchNextPage, error } = useProductsCatalog({ search });

  const allProducts = useMemo(
    () => (data?.pages ?? []).flatMap((page) => page.products).filter((product) => product.is_active),
    [data],
  );

  const occasionCounts = useMemo(() => {
    const counts = { "boas-vindas": 0, eventos: 0, relacionamento: 0, sustentaveis: 0 } as Record<OccasionId, number>;
    for (const product of allProducts) {
      const matcher = { tags: product.tags as unknown as Record<string, string[]>, categoryName: product.category?.name ?? "" };
      for (const id of OCCASION_IDS) {
        if (productMatchesOccasion(id, matcher)) counts[id] += 1;
      }
    }
    return counts;
  }, [allProducts]);

  const visibleProducts = useMemo(() => {
    const filtered = allProducts.filter((product) => {
      if (activeBudget && !(product.price >= activeBudget.min && product.price <= activeBudget.max)) return false;
      if (activeOccasion) {
        const matcher = { tags: product.tags as unknown as Record<string, string[]>, categoryName: product.category?.name ?? "" };
        return productMatchesOccasion(activeOccasion, matcher);
      }
      return true;
    });
    return filtered.slice(0, PAGE_SIZE);
  }, [activeBudget, activeOccasion, allProducts]);

  const handleAdd = (product: Product) => {
    addToActiveCart({
      product_id: product.id,
      product_name: product.name,
      product_sku: product.sku,
      product_image_url: product.image_url,
      product_price: product.price,
      quantity: product.minQuantity ?? 1,
    });
    setAdded((current) => (current.includes(product.id) ? current : [...current, product.id]));
  };

  const handleQueryChange = (value: string) => {
    setSearch(value);
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F7FAF9] text-[#173E40]">
      <PageSEO
        title="Loja de brindes personalizados"
        description="Catálogo Sicoob com produtos reais, preços por unidade e quantidades mínimas para orçamento."
        path="/loja"
      />

      <header className="sticky top-0 z-40 border-b border-[#D8E7E5] bg-white/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-3 px-4 py-3 sm:px-6 lg:flex-nowrap lg:gap-6 lg:px-8">
          <Link to="/loja" aria-label="Página inicial da loja" className="flex h-11 w-[126px] shrink-0 items-center rounded-lg bg-[#003641] px-3">
            <img src="/brand/sicoob-logo.png" alt="Sicoob" className="h-auto w-full" />
          </Link>
          <div className="relative order-3 w-full lg:order-none lg:flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4D6869]" />
            <Input
              value={search}
              onChange={(event) => handleQueryChange(event.target.value)}
              placeholder="Buscar por produto, SKU ou fornecedor"
              aria-label="Buscar produtos"
              className="h-11 rounded-full border-[#D6E4E2] pl-11"
            />
          </div>
          <div className="ml-auto flex items-center gap-2">
            {added.length > 0 && (
              <Badge className="rounded-full bg-[#E3F5F2] text-[#005E55] hover:bg-[#D4EEEA]">
                {added.length} no orçamento
              </Badge>
            )}
            <Button variant="outline" onClick={() => navigate("/carrinhos")} className="rounded-full border-[#C9DBD9]">
              Ver carrinho
            </Button>
          </div>
        </div>
      </header>

      <StoreHero />
      <StoreOccasions counts={occasionCounts} active={activeOccasion} onSelect={setActiveOccasion} />

      <main id="produtos" className="mx-auto max-w-[1500px] scroll-mt-24 px-4 py-8 sm:px-6 lg:px-8">
        <section aria-labelledby="loja-titulo">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#007A70]">Catálogo real</p>
          <h1 id="loja-titulo" className="mt-1.5 text-2xl font-bold tracking-tight text-[#003641] sm:text-3xl">
            Produtos para a sua próxima ação
          </h1>
          <p className="mt-2 text-sm text-[#4D6869]">
            Valores por unidade conforme o catálogo do fornecedor. A personalização é validada no orçamento.
          </p>

          <BudgetFilter active={activeBudget} onChange={setActiveBudget} />
        </section>

        <section aria-live="polite" className="mt-8">
          <div className="flex items-center justify-between text-sm text-[#4D6869]">
            <span>{visibleProducts.length} produtos</span>
            {hasNextPage && <span>Há mais resultados disponíveis</span>}
          </div>

          <CatalogResults
            isLoading={isLoading}
            error={error}
            products={visibleProducts}
            addedCount={added.length}
            hasNextPage={Boolean(hasNextPage)}
            isFetchingNextPage={isFetchingNextPage}
            onLoadMore={() => void fetchNextPage()}
            onAdd={handleAdd}
            onClearBudget={() => setActiveBudget(null)}
            showClearBudget={Boolean(activeBudget)}
          />
        </section>

        <StorePurchaseSteps />
      </main>
    </div>
  );
}