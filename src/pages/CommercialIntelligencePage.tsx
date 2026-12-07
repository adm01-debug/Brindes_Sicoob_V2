import { useState } from "react";
// import { MainLayout } from "@/components/layout/MainLayout";
import { PageSEO } from "@/components/seo/PageSEO";
import { IntelligenceFilterBar, type IntelligenceFilters } from "@/components/intelligence/IntelligenceFilterBar";
import { IntelligenceKPICards } from "@/components/intelligence/IntelligenceKPICards";
import { MarketIntelligenceInsightsCard } from "@/components/intelligence/MarketIntelligenceInsightsCard";
import { MarketIntelligenceChart } from "@/components/intelligence/MarketIntelligenceChart";
import { SalesOverviewChart } from "@/components/intelligence/SalesOverviewChart";
import { RevenueTrendChart } from "@/components/intelligence/RevenueTrendChart";
import { TrendingProducts } from "@/components/intelligence/TrendingProducts";
import { ProductRankingSearch } from "@/components/intelligence/ProductRankingSearch";
import { CategoryRanking } from "@/components/intelligence/CategoryRanking";
import { SupplierSales } from "@/components/intelligence/SupplierSales";
import { SegmentAnalysis } from "@/components/intelligence/SegmentAnalysis";
import { TopClients } from "@/components/intelligence/TopClients";
import { OpportunitiesCard } from "@/components/intelligence/OpportunitiesCard";
import { Brain, Clock, Download } from "lucide-react";
import { useDebouncedFilters } from "@/hooks/useDebouncedFilters";
import { useIntelligenceExport } from "@/hooks/useIntelligenceExport";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";


export default function CommercialIntelligencePage() {
  const [lastRefresh] = useState<Date>(new Date());
  const [rawFilters, setRawFilters] = useState<IntelligenceFilters>({
    days: 30,
    categoryId: null,
    categoryName: null,
    supplierId: null,
    supplierName: null,
    productId: null,
    productName: null,
  });

  // Debounce 300ms — evita refetch em cascata ao trocar filtros rapidamente
  const filters = useDebouncedFilters(rawFilters, 300);
  const setFilters = setRawFilters;

  const { toast } = useToast();
  const exportacao = useIntelligenceExport({
    days: filters.days,
    categoryId: filters.categoryId,
    supplierId: filters.supplierId,
    productId: filters.productId,
  });

  const baixar = (rotulo: string, gerar: () => boolean) => {
    if (gerar()) {
      toast({ title: "Exportado", description: `${rotulo} baixado em CSV.` });
      return;
    }
    toast({ title: "Sem dados", description: `Nada para exportar em ${rotulo.toLowerCase()}.`, variant: "destructive" });
  };

  const formatRelative = (d: Date) => {
    const diff = Math.round((Date.now() - d.getTime()) / 1000);
    if (diff < 60) return "agora";
    if (diff < 3600) return `há ${Math.floor(diff / 60)} min`;
    return `há ${Math.floor(diff / 3600)}h`;
  };

  return (
    <>
      <PageSEO
        title="Inteligência de Mercado"
        description="Painel estratégico com insights de mercado para decisões comerciais."
        path="/inteligencia-comercial"
        noIndex
      />
      <div className="w-full max-w-[1920px] mx-auto px-3 sm:px-4 lg:px-6 xl:px-8 py-3 sm:py-4 space-y-3 sm:space-y-4 pb-24 md:pb-6 animate-fade-in">
        {/* Header */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-700 flex items-center justify-center shadow-lg shadow-violet-500/20">
            <Brain className="h-5 w-5 text-primary-foreground" />
          </div>
          <div className="flex-1 min-w-0">
            <h1 data-testid="page-title-inteligencia-mercado" className="font-display text-xl font-bold text-foreground">Inteligência de Mercado</h1>
            <p className="text-sm text-muted-foreground">Produtos & Fornecedores · comportamento do mercado + vendas internas</p>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5" />
            <span>Atualizado {formatRelative(lastRefresh)}</span>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5">
                <Download className="h-3.5 w-3.5" />
                Exportar CSV
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="text-xs">Relatórios desta tela</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => baixar("KPIs", exportacao.exportarKpis)}>KPIs do período</DropdownMenuItem>
              <DropdownMenuItem onClick={() => baixar("Categorias", exportacao.exportarCategorias)}>Ranking de categorias</DropdownMenuItem>
              <DropdownMenuItem onClick={() => baixar("Produtos em alta", exportacao.exportarProdutos)}>Produtos em alta</DropdownMenuItem>
              <DropdownMenuItem onClick={() => baixar("Fornecedores", exportacao.exportarFornecedores)}>Vendas por fornecedor</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => baixar("Segmentos", exportacao.exportarSegmentos)}>Segmentos de clientes</DropdownMenuItem>
              <DropdownMenuItem onClick={() => baixar("Top clientes", exportacao.exportarClientes)}>Top clientes</DropdownMenuItem>
              <DropdownMenuItem onClick={() => baixar("Oportunidades", exportacao.exportarOportunidades)}>Oportunidades</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Filters — sticky no scroll · UI controlada por rawFilters (sem latência), refetch debounced */}
        <div className="sticky top-[calc(var(--header-h,56px)+var(--breadcrumb-h,0px))] z-20 -mx-3 sm:-mx-4 lg:-mx-6 xl:-mx-8 px-3 sm:px-4 lg:px-6 xl:px-8 py-2 bg-background/85 backdrop-blur-md border-b border-border/40">
          <IntelligenceFilterBar filters={rawFilters} onFiltersChange={setFilters} />
        </div>

        {/* KPI Summary */}
        <div className="animate-fade-in" style={{ animationDelay: "50ms" }}>
          <IntelligenceKPICards
            days={filters.days}
            categoryId={filters.categoryId}
            supplierId={filters.supplierId}
            productId={filters.productId}
            categoryName={filters.categoryName}
            supplierName={filters.supplierName}
          />
        </div>

        {/* AI Insights */}
        <div className="animate-fade-in" style={{ animationDelay: "100ms" }}>
          <MarketIntelligenceInsightsCard
            days={filters.days}
            categoryId={filters.categoryId}
            supplierId={filters.supplierId}
            productId={filters.productId}
            categoryName={filters.categoryName}
            supplierName={filters.supplierName}
            productName={filters.productName}
          />
        </div>

        {/* 1. Market Intelligence */}
        <div className="animate-fade-in" style={{ animationDelay: "150ms" }}>
          <MarketIntelligenceChart days={filters.days} supplierId={filters.supplierId} productId={filters.productId} />
        </div>

        {/* 2. Product Ranking Search — main feature */}
        <div className="animate-fade-in" style={{ animationDelay: "200ms" }}>
          <ProductRankingSearch />
        </div>

        {/* 3. Ranking de Categorias */}
        <div className="animate-fade-in" style={{ animationDelay: "250ms" }}>
          <CategoryRanking days={filters.days} categoryId={filters.categoryId} supplierId={filters.supplierId} productId={filters.productId} categoryName={filters.categoryName} />
        </div>

        {/* 4+5. Produtos em Alta + Vendas por Fornecedor */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-fade-in" style={{ animationDelay: "300ms" }}>
          <TrendingProducts days={filters.days} categoryId={filters.categoryId} supplierId={filters.supplierId} productId={filters.productId} categoryName={filters.categoryName} />
          <SupplierSales days={filters.days} categoryId={filters.categoryId} supplierId={filters.supplierId} productId={filters.productId} categoryName={filters.categoryName} />
        </div>

        {/* 5. Vendas Internas + Tendência de Receita */}
        <div className="animate-fade-in" style={{ animationDelay: "350ms" }}>
          <SalesOverviewChart days={filters.days} productId={filters.productId} />
        </div>

        <div className="animate-fade-in" style={{ animationDelay: "375ms" }}>
          <RevenueTrendChart
            days={filters.days}
            categoryId={filters.categoryId}
            supplierId={filters.supplierId}
            productId={filters.productId}
          />
        </div>

        {/* 6+7. Segmentação de clientes + Top clientes */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-fade-in" style={{ animationDelay: "400ms" }}>
          <SegmentAnalysis days={filters.days} categoryId={filters.categoryId} supplierId={filters.supplierId} />
          <TopClients days={filters.days} categoryId={filters.categoryId} supplierId={filters.supplierId} />
        </div>

        {/* 8. Oportunidades — cotado e não vendido */}
        <div className="animate-fade-in" style={{ animationDelay: "450ms" }}>
          <OpportunitiesCard days={filters.days} categoryId={filters.categoryId} supplierId={filters.supplierId} productId={filters.productId} />
        </div>
      </div>
    </>
  );
}
