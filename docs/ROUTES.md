# 🗺️ Mapa Automático de Rotas

> Documento gerado automaticamente via `scripts/generate-routes-map.mjs`

## 📂 Seção: ADMIN
| Rota | Componente |
|------|------------|
| `/admin/sicoob` | `@/pages/admin/sicoob/SicoobManagementPage` |
| `/admin/sicoob/notificacoes` | `@/pages/admin/sicoob/SicoobApprovalReconciliationPage` |
| `/admin/notificacoes` | `@/pages/admin/AdminNotificacoesPage` |
| `/admin/usuarios` | `@/pages/admin/AdminUsuariosPage` |
| `/admin/frete` | `@/pages/admin/AdminFretePage` |
| `/admin/cadastros` | `@/pages/admin/AdminCadastrosPage` |
| `/admin/cadastros/produtos/novo` | `@/pages/ProductRegistrationPage` |
| `/admin/cadastros/produtos/:id` | `@/pages/admin/AdminProductFormPage` |
| `/admin/categories` | `@/pages/admin/AdminCategoriesPage` |
| `/admin/qualidade-catalogo` | `@/pages/admin/AdminQualidadeCatalogoPage` |
| `/admin/qualidade/suites` | `@/pages/admin/AdminTestSuitesPage` |
| `/admin/centrais` | `@/pages/admin/AdminCentraisPage` |
| `/admin/singulares` | `@/pages/admin/AdminSingularesPage` |
| `/admin/pas` | `@/pages/admin/AdminPAsPage` |
| `/admin/estrutura-legada` | `@/pages/admin/AdminEstruturaLegadaPage` |
| `/admin/evidencia-aceite` | `@/pages/admin/AdminEvidenciaAprovacaoPage` |
| `/admin/cooperativas` | `@/pages/admin/AdminCooperativasPage` |
| `/admin/parametros-cooperativa` | `@/pages/admin/AdminParametrosCooperativaPage` |
| `/admin/cms` | `@/pages/admin/AdminCMSPage` |
| `/admin/newsletter` | `@/pages/admin/AdminNewsletterPage` |
| `/admin/campanhas` | `@/pages/admin/AdminCampanhasPage` |
| `/admin/verbas` | `@/pages/admin/AdminVerbasPage` |
| `/admin/validade-precos` | `@/pages/admin/PriceFreshnessSettings` |
| `/admin/limites-desconto` | `@/pages/admin/SellerDiscountLimitsAdminPage` |
| `/admin/permissoes` | `@/pages/PermissionsPage` |
| `/admin/roles` | `@/pages/RolesPage` |
| `/admin/role-permissoes` | `@/pages/RolePermissionsPage` |
| `/admin/video-variantes` | `@/pages/admin/AdminVideoVariantsPage` |
| `/admin/kit-templates` | `@/pages/admin/KitTemplatesAdminPage` |
| `/admin/usuarios/promover` | `@/pages/admin/AdminPromoverUsuarioPage` |
| `/admin/auditoria` | `@/pages/admin/AdminAuditPage` |
| `/admin/business` | `@/pages/admin/AdminBusinessDashboardPage` |
| `/admin/kit-templates/metricas` | `@/pages/admin/KitTemplatesMetricsPage` |
| `/admin/auditoria/evidencias` | `@/pages/admin/AuditEvidenceDashboard` |
| `/admin/qa/run/:id` | `@/pages/admin/qa/QARunDetailPage` |
| `/admin/auditoria/enterprise` | `@/pages/admin/AuditEnterprisePage` |
| `/dev/challenge-examples` | `@/pages/admin/DevChallengeExamplesPage` |
| `/admin/lixeira` | `@/pages/admin/AdminLixeiraPage` |
| `/admin/divida-tecnica` | `@/pages/admin/AdminDividaTecnicaPage` |
| `/admin/catalogo-cooperativa` | `@/pages/admin/AdminCatalogoCooperativaPage` |
| `/admin/remanejamento-verba` | `@/pages/admin/AdminRemanejamentoVerbaPage` |
| `/admin/carteira-vendedor` | `@/pages/admin/AdminCarteiraVendedorPage` |

## 📂 Seção: DEV
| Rota | Componente |
|------|------------|
| `/sicoob/qa/preflight` | `@/pages/admin/qa/PreflightPage` |
| `/admin/telemetria` | `@/pages/admin/AdminTelemetriaPage` |
| `/admin/performance` | `@/pages/admin/AdminPerformancePage` |
| `/admin/seguranca` | `@/pages/admin/AdminSegurancaPage` |
| `/admin/seguranca-acesso` | `@/pages/admin/AdminSegurancaAcessoPage` |
| `/admin/lgpd-acesso` | `@/pages/admin/AdminLgpdAcessoPage` |
| `/admin/conexoes` | `@/pages/admin/AdminConexoesPage` |
| `/admin/conexoes/status` | `@/pages/admin/AdminConexoesPage` |
| `/admin/external-db` | `@/pages/admin/AdminExternalDbPage` |
| `/external-db-test` | `@/pages/ExternalDatabaseTest` |
| `/admin/prompts-ia` | `@/pages/admin/AdminPromptsIAPage` |
| `/admin/workflows` | `@/pages/admin/AdminWorkflowsPage` |
| `/admin/rbac-rotas` | `@/pages/admin/AdminRbacRoutesPage` |
| `/admin/qa/preflight` | `@/pages/admin/qa/PreflightPage` |
| `/admin/qa/laboratorio` | `@/pages/QAPage` |
| `/admin/qa/release-evidences` | `@/pages/admin/qa/ReleaseEvidencesPage` |
| `/admin/seguranca/rls` | `@/pages/admin/RLSAuditPage` |
| `/admin/seguranca/chaves` | `@/pages/admin/AdminSegurancaChavesPage` |
| `/admin/seguranca/migracao-papeis` | `@/pages/admin/AdminMigracaoPapeisPage` |
| `/admin/rate-limit` | `@/pages/RateLimitDashboardPage` |
| `/admin/login-attempts` | `@/pages/admin/AdminLoginAttemptsPage` |
| `/admin/consumo-ia` | `@/pages/admin/AdminAiUsagePage` |
| `/admin/rls-denials` | `@/pages/admin/RlsDenialsAdminPage` |
| `/admin/auditoria-propriedade` | `@/pages/admin/OwnershipAuditAdminPage` |
| `/status` | `@/pages/SystemStatusPage` |

## 📂 Seção: PRODUCTS
| Rota | Componente |
|------|------------|
| `/loja` | `@/pages/sicoob/StorePage` |
| `/produtos` | `@/pages/FiltersPage` |
| `/produto/:id` | `@/pages/ProductDetail` |
| `/novidades` | `@/pages/NoveltiesPage` |
| `/filtros` | `@/pages/FiltersPage` |
| `/colecoes` | `@/pages/CollectionsPage` |
| `/colecoes/:id` | `@/pages/CollectionDetailPage` |
| `/estoque` | `@/pages/StockDashboardPage` |
| `/favoritos` | `@/pages/FavoritesPage` |
| `/comparar` | `@/pages/ComparePage` |
| `/reposicao` | `@/pages/ReplenishmentsPage` |
| `/meus-kits` | `@/pages/KitLibraryPage` |
| `/mockups/historico` | `@/pages/MockupHistoryPage` |
| `/tendencias` | `@/pages/TrendsPage` |
| `/inteligencia-comercial` | `@/pages/CommercialIntelligencePage` |
| `/ferramentas/bi` | `@/pages/BusinessIntelligencePage` |
| `/ferramentas/bi/comparar` | `@/pages/ClientComparatorPage` |
| `/dropbox` | `@/pages/DropboxBrowserPage` |

## 📂 Seção: PUBLIC
| Rota | Componente |
|------|------------|
| `/loja-demo` | `@/pages/sicoob/StorefrontDemoPage` (somente dev ou `VITE_ENABLE_DEMO_PAGES=true`) |
| `/demonstracao` | `@/pages/sicoob/DemoPortalPage` (somente dev ou `VITE_ENABLE_DEMO_PAGES=true`) |
| `/login` | `@/pages/Auth` |
| `/reset-password` | `@/pages/ResetPassword` |
| `/convite/:token` | `@/pages/sicoob/SicoobInvitationAcceptPage` |
| `/verificacao/:id` | `@/pages/VerificationPage` |
| `/sso/callback` | `@/pages/SSOCallbackPage` |
| `/colecao-publica/:token` | `@/pages/PublicCollectionPage` |
| `/approve/:token` | `@/pages/QuoteApprovalPage` |
| `/proposta/:token` | `@/pages/QuoteApprovalPage` |
| `/kit/:token` | `@/pages/PublicKitViewPage` |
| `/comparar-publica/:token` | `@/pages/PublicComparisonPage` |
| `/dossie/:token` | `@/pages/PublicDossierPage` |
| `/lista-publica/:token` | `@/pages/PublicFavoriteListPage` |
| `/magic-up-publico/:token` | `@/pages/MagicUpPublicSharePage` |
| `/public/colecao/:token` | `@/pages/PublicCollectionPage` |
| `/public/orcamento/:token/aprovacao` | `@/pages/QuoteApprovalPage` |
| `/public/kit/:token` | `@/pages/PublicKitViewPage` |
| `/public/comparativo/:token` | `@/pages/PublicComparisonPage` |
| `/public/dossie/:token` | `@/pages/PublicDossierPage` |
| `/public/favoritos/:token` | `@/pages/PublicFavoriteListPage` |
| `/blog` | `@/pages/BlogPage` |
| `/blog/:slug` | `@/pages/BlogPostPage` |

## 📂 Seção: QUOTES
| Rota | Componente |
|------|------------|
| `/orcamentos` | `@/pages/QuotesListPage` |
| `/orcamentos/dashboard` | `@/pages/QuotesDashboardPage` |
| `/orcamentos/lista` | `@/pages/QuotesListPage` |
| `/orcamentos/kanban` | `@/pages/QuotesKanbanPage` |
| `/orcamentos/templates` | `@/pages/QuoteTemplatesPage` |
| `/orcamentos/novo` | `@/pages/QuoteBuilderPage` |
| `/orcamentos/historico-aprovacoes` | `@/pages/quotes/QuoteApprovalHistoryPage` |
| `/meus-orcamentos` | `@/pages/MeusOrcamentos` |
| `/orcamentos/:id` | `@/pages/QuoteViewPage` |
| `/orcamentos/:id/editar` | `@/pages/QuoteBuilderPage` |
| `/orcamentos/:id/visualizar` | `@/pages/QuoteViewPage` |
| `/carrinhos` | `@/pages/SellerCartsPage` |
| `/carrinhos/novo` | `@/pages/SellerCartsPage` |
| `/carrinhos/:cartId` | `@/pages/SellerCartsPage` |

## 📂 Seção: SICOOB-RBAC
| Rota | Componente |
|------|------------|
| `/gestor/centros-custo` | `@/pages/sicoob/admin/CostCentersPage` |
| `/gestor/campanhas` | `@/pages/sicoob/admin/CampaignsPage` |
| `/pa/verba` | `@/pages/sicoob/PAWalletPage` |
| `/dashboard-pa` | `@/pages/sicoob/PADashboardPage` |
| `/gestor/compras` | `@/pages/GestorCompras` |
| `/gestor` | `@/pages/sicoob/GestorDashboardPage` |
| `/gestor/agregados` | `@/pages/sicoob/GestorConsolidatedOrdersPage` |
| `/gestor/convites` | `@/pages/sicoob/SicoobInvitationsPage` |
| `/gestor/aprovacoes` | `@/pages/sicoob/GestorApprovalsPage` |
| `/gestor/delegacoes` | `@/pages/sicoob/GestorDelegationsPage` |
| `/gestor/verbas` | `@/pages/sicoob/GestorBudgetsPage` |
| `/gestor/metas` | `@/pages/sicoob/GestorMetasPage` |
| `/gestor/alertas` | `@/pages/sicoob/GestorAlertsPage` |
| `/gestor/auditoria` | `@/pages/sicoob/GestorAuditPage` |
| `/gestor/marketing/artes` | `@/pages/sicoob/marketing/BrandArtworkQueuePage` |
| `/gestor/marketing/competencias` | `@/pages/sicoob/admin/BrandCompetencesPage` |
| `/vendedor/dashboard` | `@/pages/sicoob/vendedor/SellerDashboardPage` |
| `/relatorios/sicoob` | `@/pages/sicoob/reports/SicoobReportsPage` |
| `/kpis/sicoob` | `@/pages/sicoob/reports/SicoobKpiPage` |
| `/gestor/compras/revisoes` | `@/pages/sicoob/admin/OrderRevisionQueuePage` |
| `/gestor/compras/fornecedores` | `@/pages/sicoob/admin/SupplierHandoffQueuePage` |
| `/gestor/ocorrencias` | `@/pages/sicoob/GestorIncidentsPage` |
| `/central/painel` | `@/pages/sicoob/CentralPanelPage` |

## 📂 Seção: SICOOB
| Rota | Componente |
|------|------------|
| `/gestor/orcamentos` | `@/pages/GestorOrcamentos` |
| `/sicoob/pedidos` | `@/pages/sicoob/orders/OrdersPage` |
| `/sicoob/pedidos/kanban` | `@/pages/sicoob/orders/OrdersKanbanPage` |
| `/sicoob/pedidos/:id` | `@/pages/sicoob/orders/OrderDetailPage` |
| `/sicoob/logistica` | `@/pages/sicoob/LogisticsReportPage` |
| `/sicoob/vendas` | `@/pages/sicoob/orders/SellerPanelPage` |

## 📂 Seção: TOOLS
| Rota | Componente |
|------|------------|
| `/ajuda` | `@/pages/HelpCenterPage` |
| `/instalar` | `@/pages/PWAInstallPage` |
| `/mockup-generator` | `@/pages/MockupGenerator` |
| `/magic-up` | `@/pages/MagicUp` |
| `/match` | `@/pages/ProductMatchPage` |
| `/montar-kit` | `@/pages/KitBuilderPage` |
| `/simulador` | `@/pages/SimuladorWizard` |
| `/simulador-precos` | `@/pages/PriceSimulatorPage` |
| `/busca-preco` | `@/pages/AdvancedPriceSearchPage` |
| `/simulador-personalizacao` | `@/pages/PersonalizationSimulator` |
| `/busca-avancada` | `@/pages/AdvancedSearchPage` |
