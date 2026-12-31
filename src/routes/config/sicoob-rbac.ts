import { lazyWithRetry } from "@/lib/lazyWithRetry";
import { defineRoute } from "@/lib/router-utils";

/**
 * Rotas SICOOB conforme Matriz de Papéis e Permissões (v2026-04-21)
 * Implementando lacunas de rotas administrativas e dashboards de gestão.
 */
export const sicoobRbacRoutes = [
  // Centros de custo e rateio da verba
  defineRoute({ path: "/gestor/centros-custo", component: lazyWithRetry(() => import("@/pages/sicoob/admin/CostCentersPage")) }),
  defineRoute({ path: "/gestor/campanhas", component: lazyWithRetry(() => import("@/pages/sicoob/admin/CampaignsPage")) }),

  // Gestão de Verba e Dashboards PA
  defineRoute({ path: "/pa/verba", component: lazyWithRetry(() => import("@/pages/sicoob/PAWalletPage")) }),
  defineRoute({ path: "/dashboard-pa", component: lazyWithRetry(() => import("@/pages/sicoob/PADashboardPage")) }),
  
  // Módulo Gestor Singular
  defineRoute({ path: "/gestor/compras", component: lazyWithRetry(() => import("@/pages/GestorCompras")) }),
  defineRoute({ path: "/gestor", component: lazyWithRetry(() => import("@/pages/sicoob/GestorDashboardPage")) }),
  defineRoute({ path: "/gestor/agregados", component: lazyWithRetry(() => import("@/pages/sicoob/GestorConsolidatedOrdersPage")) }),
  defineRoute({ path: "/gestor/convites", component: lazyWithRetry(() => import("@/pages/sicoob/SicoobInvitationsPage")) }),
  defineRoute({ path: "/gestor/aprovacoes", component: lazyWithRetry(() => import("@/pages/sicoob/GestorApprovalsPage")) }),
  defineRoute({ path: "/gestor/delegacoes", component: lazyWithRetry(() => import("@/pages/sicoob/GestorDelegationsPage")) }),
  defineRoute({ path: "/gestor/verbas", component: lazyWithRetry(() => import("@/pages/sicoob/GestorBudgetsPage")) }),
  defineRoute({ path: "/gestor/metas", component: lazyWithRetry(() => import("@/pages/sicoob/GestorMetasPage")) }),
  defineRoute({ path: "/gestor/alertas", component: lazyWithRetry(() => import("@/pages/sicoob/GestorAlertsPage")) }),
  defineRoute({ path: "/gestor/auditoria", component: lazyWithRetry(() => import("@/pages/sicoob/GestorAuditPage")) }),

  // Competência de marca (PLB-19/SIC-071): decisão de arte separada da alçada financeira
  defineRoute({ path: "/gestor/marketing/artes", component: lazyWithRetry(() => import("@/pages/sicoob/marketing/BrandArtworkQueuePage")) }),
  defineRoute({ path: "/gestor/marketing/competencias", component: lazyWithRetry(() => import("@/pages/sicoob/admin/BrandCompetencesPage")) }),
  
  // Módulo Vendedor (Carteira)
  defineRoute({ path: "/vendedor/dashboard", component: lazyWithRetry(() => import("@/pages/sicoob/vendedor/SellerDashboardPage")) }),
  
  // Relatórios e KPIs
  defineRoute({ path: "/relatorios/sicoob", component: lazyWithRetry(() => import("@/pages/sicoob/reports/SicoobReportsPage")) }),
  defineRoute({ path: "/kpis/sicoob", component: lazyWithRetry(() => import("@/pages/sicoob/reports/SicoobKpiPage")) }),
  
  // Filas de revisao e de fornecedor do modulo Gestor
  defineRoute({ path: "/gestor/compras/revisoes", component: lazyWithRetry(() => import("@/pages/sicoob/admin/OrderRevisionQueuePage")) }),
  defineRoute({ path: "/gestor/compras/fornecedores", component: lazyWithRetry(() => import("@/pages/sicoob/admin/SupplierHandoffQueuePage")) }),
  defineRoute({ path: "/gestor/ocorrencias", component: lazyWithRetry(() => import("@/pages/sicoob/GestorIncidentsPage")) }),
  defineRoute({ path: "/central/painel", component: lazyWithRetry(() => import("@/pages/sicoob/CentralPanelPage")) }),
] as const;
