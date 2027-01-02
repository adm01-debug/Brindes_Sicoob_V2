/**
 * ProductMatchPage — "Match" tool for sellers.
 * Side-by-side layout: selected product on the left, matches on the right.
 * v3: Sub-components extracted to product-match/ folder.
 */
import { useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
// import { MainLayout } from "@/components/layout/MainLayout";
import { PageSEO } from '@/components/seo/PageSEO';
import { useProducts, mapPromobrindToProduct, type Product } from '@/hooks/useProducts';
import type { PromobrindProduct } from '@/lib/external-db/product-types';
import { useProductMatch, type MatchFilters, type MatchResult } from '@/hooks/useProductMatch';
import { MOCK_MATCH_PRODUCTS } from '@/data/mock-match-products';
import { isDemoMode } from './trends/is-demo-mode';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { MatchFiltersPanel } from './product-match/MatchFiltersPanel';
import { ProductSearchPanel } from './product-match/ProductSearchPanel';
import { SelectedProductCard, MatchCard, MATCH_TYPE_CONFIG } from './product-match/MatchCards';
import { cn } from '@/lib/utils';
import { Search, Target, Package, Zap, Sparkles } from 'lucide-react';

/** Sem catalogo real e sem modo demo nao ha o que mostrar: a tela explica o motivo. */
function semCatalogoParaMostrar(dbProducts: Product[], demo: boolean): boolean {
  return !demo && dbProducts.length === 0;
}

/** Os mesmos produtos que vieram da pagina de catalogo, sem repetir id. */
function mergeCatalogo(...listas: Product[][]): Product[] {
  const porId = new Map<string, Product>();
  for (const lista of listas) for (const produto of lista) if (!porId.has(produto.id)) porId.set(produto.id, produto);
  return [...porId.values()];
}

/**
 * Candidatos do match para o produto escolhido. A busca geral da pagina para em
 * 500 itens (o catalogo tem mais de 6.100), entao produto de outra faixa
 * alfabetica nunca entrava no calculo. Aqui os produtos da mesma categoria sao
 * buscados na origem, que e onde estao os identicos e os similares.
 */
function useCandidatosDaCategoria(produto: Product | null) {
  const categoria =
    (produto as (Product & { main_category_id?: string | null }) | null)?.main_category_id ??
    produto?.category_id ??
    null;
  return useQuery({
    queryKey: ['match-candidatos-categoria', categoria],
    enabled: Boolean(categoria),
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      if (!categoria) return [] as Product[];
      const { fetchPromobrindProducts } = await import('@/lib/external-db');
      const crus = await fetchPromobrindProducts({
        filters: { main_category_id: categoria },
        limit: 1000,
      });
      return (crus as unknown as PromobrindProduct[]).map(mapPromobrindToProduct);
    },
  });
}

/** Identifica o catalogo ficticio: so aparece quando ele esta de fato na tela. */
function AvisoModoDemo({ demo, catalogo }: { demo: boolean; catalogo: Product[] }) {
  if (!demo || catalogo.length > 0) return null;
  return <p className="text-xs font-medium text-warning">MODO DEMO — dados fictícios para avaliação</p>;
}

/** Catalogo real quando ha; ficticio so em modo demo; nada em caso de falha. */
function escolherProdutos(dbProducts: Product[], demo: boolean): Product[] {
  if (dbProducts.length > 0) return dbProducts;
  return demo ? MOCK_MATCH_PRODUCTS : [];
}

/**
 * Carregando, falha e vazio do catalogo externo. Sem isto a pagina caia no
 * catalogo ficticio e apresentava produto inventado como produto real.
 */
function MatchSemCatalogo({
  isLoading,
  isError,
  error,
  onRetry,
}: {
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  onRetry: () => void;
}) {
  if (isLoading)
    return (
      <div className="space-y-3" data-testid="match-catalogo-carregando">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-[420px]" />
      </div>
    );
  if (isError) {
    const configuracaoFaltando = /CATALOG_NOT_CONFIGURED|CATALOG_READ_ONLY/.test(
      error?.message ?? '',
    );
    return (
      <div role="alert" data-testid="match-catalogo-erro">
        <EmptyState
          variant="products"
          title={
            configuracaoFaltando
              ? 'Catálogo temporariamente indisponível'
              : 'Não foi possível carregar o catálogo'
          }
          description={
            configuracaoFaltando
              ? 'A consulta aos produtos ainda precisa ser configurada. Fale com a equipe responsável.'
              : 'Houve uma falha na consulta aos produtos. Nenhum produto é exibido para não misturar dado real com exemplo.'
          }
          action={configuracaoFaltando ? undefined : { label: 'Tentar novamente', onClick: onRetry }}
          className="min-h-[420px]"
        />
      </div>
    );
  }
  return (
    <div data-testid="match-catalogo-vazio">
      <EmptyState
        variant="products"
        title="Catálogo sem itens no momento"
        description="O catálogo respondeu sem produtos, então não há base para calcular match."
        action={{ label: 'Tentar novamente', onClick: onRetry }}
        className="min-h-[420px]"
      />
    </div>
  );
}

export default function ProductMatchPage() {
  const navigate = useNavigate();
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [filters, setFilters] = useState<Partial<MatchFilters>>({
    minScore: 10,
    matchTypes: ['identical', 'similar', 'complementary'],
    onlyInStock: false,
  });

  const {
    data: dbProducts = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useProducts();
  // O catalogo ficticio agora exige ?demo=1, como em src/pages/trends/is-demo-mode.ts.
  // Antes o fallback era incondicional: catalogo externo fora do ar ou vazio e a tela
  // mostrava 96 produtos inventados, com preco e SKU plausiveis, como se fossem o
  // catalogo real — indistinguivel de dado verdadeiro para quem vende.
  const demo = isDemoMode();
  const baseProducts = useMemo(() => escolherProdutos(dbProducts, demo), [dbProducts, demo]);
  const candidatosDaCategoria = useCandidatosDaCategoria(selectedProduct);
  // Em demo o catalogo e ficticio de proposito: misturar com a origem seria pior.
  const allProducts = useMemo(
    () =>
      demo
        ? baseProducts
        : mergeCatalogo(baseProducts, candidatosDaCategoria.data ?? []),
    [demo, baseProducts, candidatosDaCategoria.data],
  );
  const { matches } = useProductMatch(selectedProduct, allProducts, filters);

  const categories = useMemo(() => {
    const cats = new Set<string>();
    allProducts.forEach(p => p.category?.name && cats.add(p.category.name));
    return [...cats].sort();
  }, [allProducts]);

  const suppliers = useMemo(() => {
    const sups = new Set<string>();
    allProducts.forEach(p => p.supplier?.name && sups.add(p.supplier.name));
    return [...sups].sort();
  }, [allProducts]);

  const stats = useMemo(() => {
    const byType = { identical: 0, similar: 0, complementary: 0 };
    matches.forEach(m => byType[m.matchType]++);
    return byType;
  }, [matches]);

  const toggleMatchType = useCallback((type: MatchResult['matchType']) => {
    setFilters(prev => {
      const current = prev.matchTypes || ['identical', 'similar', 'complementary'];
      const updated = current.includes(type)
        ? current.filter(t => t !== type)
        : [...current, type];
      return { ...prev, matchTypes: updated.length > 0 ? updated : current };
    });
  }, []);

  const seo = (
    <PageSEO
      title="Match de Produtos"
      description="Encontre produtos idênticos, semelhantes e complementares para venda cruzada."
      path="/match"
    />
  );

  if (semCatalogoParaMostrar(dbProducts, demo)) {
    return (
      <>
        {seo}
        <div className="mx-auto max-w-[1600px] space-y-4 p-3">
          <MatchSemCatalogo
            isLoading={isLoading}
            isError={isError}
            error={error}
            onRetry={() => void refetch()}
          />
        </div>
      </>
    );
  }

  return (
    <>
      {seo}

      <div className="max-w-[1600px] mx-auto space-y-4 animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/20">
              <Zap className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 data-testid="page-title-match-produtos" className="font-display text-xl font-bold text-foreground">Match de Produtos</h1>
              <p className="text-xs text-muted-foreground">
                Encontre produtos idênticos, semelhantes e complementares
              </p>
              <AvisoModoDemo demo={demo} catalogo={dbProducts} />
            </div>
          </div>

          {selectedProduct && matches.length > 0 && (
            <div className="flex items-center gap-2">
              {(Object.entries(MATCH_TYPE_CONFIG) as [MatchResult['matchType'], typeof MATCH_TYPE_CONFIG[keyof typeof MATCH_TYPE_CONFIG]][]).map(([type, cfg]) => {
                const Icon = cfg.icon;
                const count = stats[type];
                const active = (filters.matchTypes || []).includes(type);
                return (
                  <button
                    key={type}
                    onClick={() => toggleMatchType(type)}
                    className={cn(
                      'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold border transition-all',
                      active
                        ? `${cfg.color} border-transparent shadow-sm`
                        : 'bg-muted/50 text-muted-foreground border-border/40 opacity-60 hover:opacity-100'
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {cfg.label}
                    <span className="ml-1 text-[10px] opacity-80">({count})</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Main grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[280px_300px_1fr] gap-4 xl:gap-5">
          {/* Column 1: Product search */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              <Search className="h-3.5 w-3.5" />
              Buscar Produto
            </div>
            <ProductSearchPanel
              products={allProducts}
              onSelect={setSelectedProduct}
              selectedId={selectedProduct?.id}
            />
          </div>

          {/* Column 2: Selected product + Filters */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              <Target className="h-3.5 w-3.5" />
              Produto Selecionado
            </div>

            {selectedProduct ? (
              <>
                <SelectedProductCard product={selectedProduct} />
                <MatchFiltersPanel filters={filters} setFilters={setFilters} categories={categories} suppliers={suppliers} />
              </>
            ) : (
              <Card className="border-dashed border-border/40">
                <CardContent className="p-8 flex flex-col items-center justify-center text-center gap-3">
                  <div className="p-3 rounded-full bg-muted/50">
                    <Target className="h-8 w-8 text-muted-foreground/50" />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Selecione um produto na lista ao lado para encontrar matches
                  </p>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Column 3: Matches */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <Sparkles className="h-3.5 w-3.5" />
                Matches Encontrados
                {matches.length > 0 && (
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0 ml-1">{matches.length}</Badge>
                )}
              </div>
            </div>

            {!selectedProduct ? (
              <Card className="border-dashed border-border/40">
                <CardContent className="p-12 flex flex-col items-center justify-center text-center gap-3">
                  <div className="p-4 rounded-full bg-muted/50">
                    <Zap className="h-10 w-10 text-muted-foreground/30" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground/60">Nenhum produto selecionado</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Busque e selecione um produto para encontrar matches automáticos
                    </p>
                  </div>
                </CardContent>
              </Card>
            ) : matches.length === 0 ? (
              <Card className="border-dashed border-border/40">
                <CardContent className="p-12 flex flex-col items-center justify-center text-center gap-3">
                  <div className="p-4 rounded-full bg-muted/50">
                    <Package className="h-10 w-10 text-muted-foreground/30" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground/60">Nenhum match encontrado</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Tente reduzir o score mínimo ou remover filtros
                    </p>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <ScrollArea className="h-[calc(100vh-14rem)]">
                <div className="space-y-2 pr-3">
                  {matches.map((match) => (
                    <MatchCard
                      key={match.product.id}
                      match={match}
                      onNavigate={(id) => navigate(`/produto/${id}`)}
                    />
                  ))}
                </div>
              </ScrollArea>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
