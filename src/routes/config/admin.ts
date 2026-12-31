import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { defineRoute } from '@/lib/router-utils';

/**
 * Rotas Administrativas - Portal Sicoob
 * Refatoradas para excelência técnica 10/10
 */
export const adminRoutes = [
  defineRoute({
    path: '/admin/sicoob',
    component: lazyWithRetry(() => import('@/pages/admin/sicoob/SicoobManagementPage')),
  }),
  defineRoute({
    path: '/admin/sicoob/notificacoes',
    component: lazyWithRetry(() => import('@/pages/admin/sicoob/SicoobApprovalReconciliationPage')),
  }),
  defineRoute({
    path: '/admin/notificacoes',
    component: lazyWithRetry(() => import('@/pages/admin/AdminNotificacoesPage')),
  }),
  defineRoute({
    path: '/admin/usuarios',
    component: lazyWithRetry(() => import('@/pages/admin/AdminUsuariosPage')),
  }),
  defineRoute({
    path: '/admin/frete',
    component: lazyWithRetry(() => import('@/pages/admin/AdminFretePage')),
  }),
  defineRoute({
    path: '/admin/cadastros',
    component: lazyWithRetry(() => import('@/pages/admin/AdminCadastrosPage')),
  }),
  defineRoute({
    path: '/admin/cadastros/produtos/novo',
    component: lazyWithRetry(() => import('@/pages/ProductRegistrationPage')),
  }),
  defineRoute({
    path: '/admin/cadastros/produtos/:id',
    component: lazyWithRetry(() => import('@/pages/admin/AdminProductFormPage')),
  }),
  defineRoute({
    path: '/admin/categories',
    component: lazyWithRetry(() => import('@/pages/admin/AdminCategoriesPage')),
  }),
  defineRoute({
    path: '/admin/qualidade-catalogo',
    component: lazyWithRetry(() => import('@/pages/admin/AdminQualidadeCatalogoPage')),
  }),
  defineRoute({
    path: '/admin/qualidade/suites',
    component: lazyWithRetry(() => import('@/pages/admin/AdminTestSuitesPage')),
  }),
  defineRoute({
    path: '/admin/centrais',
    component: lazyWithRetry(() => import('@/pages/admin/AdminCentraisPage')),
  }),
  defineRoute({
    path: '/admin/singulares',
    component: lazyWithRetry(() => import('@/pages/admin/AdminSingularesPage')),
  }),
  defineRoute({
    path: '/admin/pas',
    component: lazyWithRetry(() => import('@/pages/admin/AdminPAsPage')),
  }),
  defineRoute({
    path: '/admin/estrutura-legada',
    component: lazyWithRetry(() => import('@/pages/admin/AdminEstruturaLegadaPage')),
  }),
  defineRoute({
    path: '/admin/evidencia-aceite',
    component: lazyWithRetry(() => import('@/pages/admin/AdminEvidenciaAprovacaoPage')),
  }),
  defineRoute({
    path: '/admin/cooperativas',
    component: lazyWithRetry(() => import('@/pages/admin/AdminCooperativasPage')),
  }),
  defineRoute({
    path: '/admin/parametros-cooperativa',
    component: lazyWithRetry(() => import('@/pages/admin/AdminParametrosCooperativaPage')),
  }),
  defineRoute({
    path: '/admin/cms',
    component: lazyWithRetry(() => import('@/pages/admin/AdminCMSPage')),
  }),
  defineRoute({
    path: '/admin/newsletter',
    component: lazyWithRetry(() => import('@/pages/admin/AdminNewsletterPage')),
  }),
  defineRoute({
    path: '/admin/campanhas',
    component: lazyWithRetry(() => import('@/pages/admin/AdminCampanhasPage')),
  }),
  defineRoute({
    path: '/admin/verbas',
    component: lazyWithRetry(() => import('@/pages/admin/AdminVerbasPage')),
  }),
  // ADM-11: a tela declara-se admin-only e as policies de
  // `product_price_freshness_overrides` exigem `is_admin` (admin/dev/supervisor).
  // Em `devRoutes` ela ficava sob DevRoute e o supervisor recebia acesso negado
  // por um link que o menu mostrava.
  defineRoute({
    path: '/admin/validade-precos',
    component: lazyWithRetry(() => import('@/pages/admin/PriceFreshnessSettings')),
  }),
  defineRoute({
    path: '/admin/limites-desconto',
    component: lazyWithRetry(() => import('@/pages/admin/SellerDiscountLimitsAdminPage')),
  }),
  defineRoute({
    path: '/admin/permissoes',
    component: lazyWithRetry(() => import('@/pages/PermissionsPage')),
  }),
  defineRoute({
    path: '/admin/roles',
    component: lazyWithRetry(() => import('@/pages/RolesPage')),
  }),
  defineRoute({
    path: '/admin/role-permissoes',
    component: lazyWithRetry(() => import('@/pages/RolePermissionsPage')),
  }),
  defineRoute({
    path: '/admin/video-variantes',
    component: lazyWithRetry(() => import('@/pages/admin/AdminVideoVariantsPage')),
  }),
  defineRoute({
    path: '/admin/kit-templates',
    component: lazyWithRetry(() => import('@/pages/admin/KitTemplatesAdminPage')),
  }),
  defineRoute({
    path: '/admin/usuarios/promover',
    component: lazyWithRetry(() => import('@/pages/admin/AdminPromoverUsuarioPage')),
  }),
  defineRoute({
    path: '/admin/auditoria',
    component: lazyWithRetry(() => import('@/pages/admin/AdminAuditPage')),
  }),
  defineRoute({
    path: '/admin/business',
    component: lazyWithRetry(() => import('@/pages/admin/AdminBusinessDashboardPage')),
  }),
  defineRoute({
    path: '/admin/kit-templates/metricas',
    component: lazyWithRetry(() => import('@/pages/admin/KitTemplatesMetricsPage')),
  }),
  defineRoute({
    path: '/admin/auditoria/evidencias',
    component: lazyWithRetry(() => import('@/pages/admin/AuditEvidenceDashboard')),
  }),
  defineRoute({
    path: '/admin/qa/run/:id',
    component: lazyWithRetry(() => import('@/pages/admin/qa/QARunDetailPage')),
  }),
  defineRoute({
    path: '/admin/auditoria/enterprise',
    component: lazyWithRetry(() => import('@/pages/admin/AuditEnterprisePage')),
  }),
  defineRoute({
    path: '/dev/challenge-examples',
    component: lazyWithRetry(() => import('@/pages/admin/DevChallengeExamplesPage')),
  }),
  // Telas administrativas que existiam sem rota (lixeira, divida tecnica,
  // catalogo por cooperativa, remanejamento de verba e carteira do vendedor).
  defineRoute({
    path: '/admin/lixeira',
    component: lazyWithRetry(() => import('@/pages/admin/AdminLixeiraPage')),
  }),
  defineRoute({
    path: '/admin/divida-tecnica',
    component: lazyWithRetry(() => import('@/pages/admin/AdminDividaTecnicaPage')),
  }),
  defineRoute({
    path: '/admin/catalogo-cooperativa',
    component: lazyWithRetry(() => import('@/pages/admin/AdminCatalogoCooperativaPage')),
  }),
  defineRoute({
    path: '/admin/remanejamento-verba',
    component: lazyWithRetry(() => import('@/pages/admin/AdminRemanejamentoVerbaPage')),
  }),
  defineRoute({
    path: '/admin/carteira-vendedor',
    component: lazyWithRetry(() => import('@/pages/admin/AdminCarteiraVendedorPage')),
  }),
] as const;
