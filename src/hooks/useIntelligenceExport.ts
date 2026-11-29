/**
 * Exportação CSV da Inteligência Comercial.
 * Cobre o que o gestor precisa levar para reunião: KPIs, ranking de categorias,
 * produtos em alta, fornecedores, segmentos, top clientes e oportunidades.
 * Reaproveita o exportador genérico de `lib/trends-export` (BOM UTF-8 + escape).
 */
import { useCallback } from 'react';
import { exportTrendsCsv } from '@/lib/trends-export';
import {
  useCommercialKPIs,
  useTrendingProducts,
  useCategoryRanking,
  useSupplierSales,
  useSegmentAnalysis,
  useTopClients,
  useOpportunities,
  type CategoryRankingItem,
} from '@/hooks/useCommercialIntelligence';

interface ExportFiltros {
  days: number;
  categoryId?: string | null;
  supplierId?: string | null;
  productId?: string | null;
}

const brl = (valor: number) => valor.toFixed(2).replace('.', ',');

export function useIntelligenceExport(filtros: ExportFiltros) {
  const { days, categoryId, supplierId, productId } = filtros;
  const { data: kpis } = useCommercialKPIs(days, categoryId, supplierId, productId);
  const { data: categorias } = useCategoryRanking(days, categoryId, supplierId, productId);
  const { data: produtos } = useTrendingProducts(days, categoryId, supplierId, productId, 200);
  const { data: fornecedores } = useSupplierSales(days, categoryId, supplierId, productId);
  const { data: segmentos } = useSegmentAnalysis(days, categoryId, supplierId, productId);
  const { data: clientes } = useTopClients(days, categoryId, supplierId, productId);
  const { data: oportunidades } = useOpportunities(days, categoryId, supplierId, productId);

  const exportarKpis = useCallback(() => {
    if (!kpis) return false;
    exportTrendsCsv('inteligencia_comercial_kpis', [
      {
        Periodo: `${days} dias`,
        Orcamentos: kpis.totalQuotes,
        Pedidos: kpis.totalOrders,
        'Conversao %': kpis.conversionRate,
        'Receita (R$)': brl(kpis.totalRevenue),
        'Ticket medio (R$)': brl(kpis.averageTicket),
      },
    ]);
    return true;
  }, [kpis, days]);

  const exportarCategorias = useCallback(() => {
    // useCategoryRanking devolve `{ items, marketAvailable, marketError }`; sem sessão o
    // hook expõe `never[]`, por isso o formato é estreitado aqui.
    const itens: CategoryRankingItem[] = Array.isArray(categorias) ? categorias : categorias?.items ?? [];
    if (!itens.length) return false;
    exportTrendsCsv(
      'inteligencia_comercial_categorias',
      itens.map((item) => ({
        Categoria: item.categoryName,
        'Receita interna (R$)': brl(item.internalRevenue),
        'Quantidade vendida': item.internalQty,
        Pedidos: item.internalOrders,
        'Saida de estoque no mercado': item.marketDepleted,
        Score: Math.round(item.totalScore),
      })),
    );
    return true;
  }, [categorias]);

  const exportarProdutos = useCallback(() => {
    if (!produtos?.length) return false;
    exportTrendsCsv(
      'inteligencia_comercial_produtos',
      produtos.map((item) => ({
        Produto: item.productName,
        SKU: item.productSku ?? '',
        Pedidos: item.orderCount,
        Quantidade: item.totalQuantity,
        'Receita (R$)': brl(item.totalRevenue),
        Orcamentos: item.quoteCount,
        'Conversao %': item.conversionRate,
        Tendencia: item.trend,
      })),
    );
    return true;
  }, [produtos]);

  const exportarFornecedores = useCallback(() => {
    if (!fornecedores?.length) return false;
    exportTrendsCsv(
      'inteligencia_comercial_fornecedores',
      fornecedores.map((item) => ({
        Fornecedor: item.supplierName,
        Itens: item.orderCount,
        Produtos: item.productCount,
        'Receita (R$)': brl(item.revenue),
      })),
    );
    return true;
  }, [fornecedores]);

  const exportarSegmentos = useCallback(() => {
    if (!segmentos?.length) return false;
    exportTrendsCsv(
      'inteligencia_comercial_segmentos',
      segmentos.map((item) => ({
        Segmento: item.segment,
        Pedidos: item.orderCount,
        'Receita (R$)': brl(item.revenue),
        'Ticket medio (R$)': brl(item.averageTicket),
      })),
    );
    return true;
  }, [segmentos]);

  const exportarClientes = useCallback(() => {
    if (!clientes?.length) return false;
    exportTrendsCsv(
      'inteligencia_comercial_top_clientes',
      clientes.map((item) => ({
        Cliente: item.clientName,
        Empresa: item.company ?? '',
        Pedidos: item.orderCount,
        'Receita (R$)': brl(item.revenue),
        'Ticket medio (R$)': brl(item.averageTicket),
      })),
    );
    return true;
  }, [clientes]);

  const exportarOportunidades = useCallback(() => {
    if (!oportunidades?.length) return false;
    exportTrendsCsv(
      'inteligencia_comercial_oportunidades',
      oportunidades.map((item) => ({
        Produto: item.productName,
        SKU: item.productSku ?? '',
        Orcamentos: item.quoteCount,
        Pedidos: item.orderCount,
        'Conversao %': item.conversionRate,
        Score: Math.round(item.opportunityScore),
        Motivo: item.reason,
      })),
    );
    return true;
  }, [oportunidades]);

  return {
    exportarKpis,
    exportarCategorias,
    exportarProdutos,
    exportarFornecedores,
    exportarSegmentos,
    exportarClientes,
    exportarOportunidades,
  };
}