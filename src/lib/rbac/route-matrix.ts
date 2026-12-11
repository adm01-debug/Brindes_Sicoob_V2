/**
 * SSOT auditável da matriz de acesso por rota.
 *
 * Esta tabela é a fonte única para a página /admin/rbac-rotas.
 * Atualize SEMPRE que adicionar/remover uma rota técnica ou trocar guard.
 *
 * Convenções:
 *  - guard:    componente real usado no roteador (App.tsx).
 *  - role:     papel mínimo necessário, na nomenclatura do app.
 *  - mfaAal2:  exige sessão AAL2 (DevRoute e AdminRoute aplicam).
 *  - rlsHelper: função SQL preferencial nas RLS policies relacionadas.
 *  - notes:    observações operacionais (histórico, escopo).
 */

export type RouteRole = "public" | "authenticated" | "admin" | "dev" | "gestor_compras" | "gerente_pa" | "vendedor";
export type RouteGuard =
  | "public"
  | "ProtectedRoute"
  | "AdminRoute"
  | "DevRoute"
  | "SicoobRoute";

export interface RbacRouteEntry {
  path: string;
  label: string;
  guard: RouteGuard;
  role: RouteRole;
  mfaAal2: boolean;
  rlsHelper?: string;
  notes?: string;
  category:
    | "telemetry"
    | "connections"
    | "secrets"
    | "audit"
    | "ai"
    | "ops"
    | "admin"
    | "user"
    | "public"
    | "catalog";
}

/** Lista canônica e ordenada das rotas do app. */
export const RBAC_ROUTES: RbacRouteEntry[] = [
  // ─── Públicas ─────────────────────────────────────────────────────────
  { path: "/login", label: "Login", guard: "public", role: "public", mfaAal2: false, category: "public" },
  { path: "/reset-password", label: "Redefinir senha", guard: "public", role: "public", mfaAal2: false, category: "public" },
  { path: "/approve/:token", label: "Aprovação pública de orçamento", guard: "public", role: "public", mfaAal2: false, category: "public" },
  { path: "/proposta/:token", label: "Proposta pública", guard: "public", role: "public", mfaAal2: false, category: "public" },
  { path: "/kit/:token", label: "Kit público", guard: "public", role: "public", mfaAal2: false, category: "public" },
  { path: "/lista-publica/:token", label: "Lista de favoritos pública", guard: "public", role: "public", mfaAal2: false, category: "public" },
  { path: "/colecao-publica/:token", label: "Coleção pública", guard: "public", role: "public", mfaAal2: false, category: "public" },
  { path: "/comparar-publica/:token", label: "Comparação pública", guard: "public", role: "public", mfaAal2: false, category: "public" },
  { path: "/dossie/:token", label: "Dossiê público", guard: "public", role: "public", mfaAal2: false, category: "public" },
  { path: "/magic-up-publico/:token", label: "Imagem Magic Up pública", guard: "public", role: "public", mfaAal2: false, category: "public" },
  { path: "/sso/callback", label: "Callback SSO", guard: "public", role: "public", mfaAal2: false, category: "public" },

  // ─── Autenticadas (qualquer papel logado) ────────────────────────────
  { path: "/", label: "Início / Catálogo", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "catalog" },
  { path: "/dashboard", label: "Dashboard pessoal", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/perfil", label: "Meu perfil", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user", notes: "Nome, telefone, foto e senha pelo próprio usuário (FE-013)." },
  { path: "/ajuda", label: "Central de Ajuda", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/instalar", label: "Instalar aplicativo", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/produtos", label: "Produtos", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "catalog" },
  { path: "/orcamentos", label: "Orçamentos", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/carrinhos", label: "Carrinhos", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/carrinhos/novo", label: "Novo carrinho", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/carrinhos/:cartId", label: "Detalhe do carrinho", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/favoritos", label: "Favoritos", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/comparar", label: "Comparador", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/colecoes", label: "Coleções", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/estoque", label: "Dashboard de Estoque", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/inteligencia-comercial", label: "Inteligência Comercial", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/ferramentas/bi", label: "Business Intelligence", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/tendencias", label: "Tendências", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user", notes: "Vive em productRoutes, sob ProtectedRoute (ADM-13)." },

  // ─── Admin (gestão funcional, exige AAL2) ─────────────────────────────
  { path: "/admin/usuarios", label: "Usuários", guard: "AdminRoute", role: "admin", mfaAal2: true, rlsHelper: "is_admin / has_role(_,'admin')", category: "admin" },
  { path: "/admin/usuarios/promover", label: "Promover usuário", guard: "AdminRoute", role: "admin", mfaAal2: true, rlsHelper: "is_admin", category: "admin", notes: "Step-up de segurança aplicado no diálogo." },
  { path: "/admin/cadastros", label: "Cadastros", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin" },
  { path: "/admin/cadastros/produtos/novo", label: "Cadastrar produto", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin", notes: "Consulta ao catalogo mestre (somente leitura: mantido no Promo Gifts V4 e sincronizado)." },
  { path: "/admin/cadastros/produtos/:id", label: "Editar produto", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin", notes: "Historico de auditoria, duplicar e exportar PDF do catalogo mestre (somente leitura)." },
  { path: "/admin/newsletter", label: "Newsletter", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin" },
  { path: "/admin/campanhas", label: "Campanhas", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin" },
  { path: "/admin/centrais", label: "Centrais", guard: "AdminRoute", role: "admin", mfaAal2: true, rlsHelper: "sicoob_centrais_admin_* (is_admin)", category: "admin" },
  { path: "/admin/singulares", label: "Singulares", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin" },
  { path: "/admin/pas", label: "Postos de Atendimento", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin" },
  { path: "/admin/estrutura-legada", label: "Estrutura legada", guard: "AdminRoute", role: "admin", mfaAal2: true, rlsHelper: "is_supervisor_or_above", category: "admin", notes: "Somente leitura: RPC reconciliar_estrutura_legada compara singulares, pa_singularidades e pontos_atendimento com cooperativas/postos_atendimento." },
  { path: "/admin/cooperativas", label: "Cooperativas", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin" },
  { path: "/admin/permissoes", label: "Permissões", guard: "AdminRoute", role: "admin", mfaAal2: true, rlsHelper: "is_admin", category: "admin" },
  { path: "/admin/roles", label: "Papéis", guard: "AdminRoute", role: "admin", mfaAal2: true, rlsHelper: "is_admin", category: "admin" },
  { path: "/admin/role-permissoes", label: "Permissões de Papéis", guard: "AdminRoute", role: "admin", mfaAal2: true, rlsHelper: "is_admin", category: "admin" },
  { path: "/admin/temas", label: "Skins / Temas", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "admin", notes: "Preferência visual local (localStorage). Disponível para qualquer usuário autenticado." },
  { path: "/admin/kit-templates", label: "Templates de Kit", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin" },
  { path: "/admin/business", label: "Dashboard Executivo", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin" },
  { path: "/admin/limites-desconto", label: "Limites de desconto", guard: "AdminRoute", role: "admin", mfaAal2: true, rlsHelper: "is_admin()", category: "admin", notes: "Teto de desconto por papel; lido no calculo do orcamento." },
  { path: "/admin/auditoria", label: "Trilha de auditoria", guard: "AdminRoute", role: "admin", mfaAal2: true, rlsHelper: "can_view_audit_logs", category: "audit" },
  { path: "/admin/auditoria/enterprise", label: "Auditoria enterprise (RLS)", guard: "AdminRoute", role: "admin", mfaAal2: true, rlsHelper: "can_view_audit_logs", category: "audit", notes: "Cobertura de RLS e saude de seguranca via check_security_health." },
  { path: "/admin/auditoria/evidencias", label: "Evidencias de auditoria", guard: "AdminRoute", role: "admin", mfaAal2: true, rlsHelper: "can_view_audit_logs", category: "audit", notes: "Le rls_denial_log com polling de 30s." },
  { path: "/admin/kit-templates/metricas", label: "Metricas de templates de kit", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin" },
  { path: "/simulador-personalizacao", label: "Simulador de personalizacao", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user", notes: "Calculo de personalizacao sem gerar mockup." },
  { path: "/busca-avancada", label: "Busca avancada", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user", notes: "Busca com sugestoes, historico, voz e foto." },
  { path: "/dev/challenge-examples", label: "Exemplos de challenge", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "ops", notes: "Documentacao interativa do useDevChallenge." },
  { path: "/admin/qa/run/:id", label: "Detalhe de execucao de QA", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "ops", notes: "Le qa_runs e qa_run_steps." },
  { path: "/admin/video-variantes", label: "Vídeos por variante", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin" },
  { path: "/admin/categories", label: "Categorias", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin" },
  { path: "/admin/qualidade-catalogo", label: "Qualidade do catálogo", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "catalog", notes: "Contagens reais via varredura paginada do catálogo (ADM-32)." },
  { path: "/admin/qualidade/suites", label: "Execuções de testes", guard: "AdminRoute", role: "admin", mfaAal2: true, rlsHelper: "can_view_telemetry", category: "ops", notes: "Le test_suites_runs (escrita so pela RPC registrar_test_suite_run, service_role)." },
  { path: "/admin/recomendacoes-ramo", label: "Recomendações por ramo", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin", notes: "Curadoria do BI por setor; ADM-39. Leitura em industry_recommendations (RLS de escrita por is_supervisor_or_above)." },
  { path: "/admin/cms", label: "CMS", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin" },
  { path: "/admin/verbas", label: "Verbas", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin" },
  { path: "/admin/sicoob", label: "Gestão SICOOB", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin" },
  { path: "/admin/sicoob/notificacoes", label: "Notificações Sicoob", guard: "AdminRoute", role: "admin", mfaAal2: true, rlsHelper: "is_supervisor_or_above", category: "admin", notes: "Operação e reconciliação da outbox de aprovações." },
  { path: "/admin/notificacoes", label: "Hub de notificações", guard: "AdminRoute", role: "admin", mfaAal2: true, rlsHelper: "is_admin", category: "admin", notes: "Canais de entrega (notification_channels) e modelos de texto (notification_templates); leitura e escrita só is_admin()." },
  { path: "/admin/design-system/colors", label: "Cores do design system", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin", notes: "Documentação dos tokens de cor; rota vive em App.tsx sob AdminRoute." },
  { path: "/admin/saude-testes", label: "Saúde dos testes", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "ops", notes: "Painel de cobertura e resultados; rota vive em App.tsx sob AdminRoute." },

  // ─── Sicoob (guard SicoobRoute, papel por SICOOB_ROUTE_ACCESS) ────────
  // A lista abaixo espelha src/lib/access/role-policy.ts: o que manda em produção
  // é rolesForSicoobPath; aqui fica o retrato auditável da mesma regra.
  { path: "/pa/verba", label: "Verba do PA", guard: "SicoobRoute", role: "gerente_pa", mfaAal2: false, category: "admin", notes: "Carteira de verba do PA (SICOOB_ROUTE_ACCESS)." },
  { path: "/dashboard-pa", label: "Dashboard do PA", guard: "SicoobRoute", role: "gerente_pa", mfaAal2: false, category: "admin", notes: "Painel do posto de atendimento." },
  { path: "/gestor", label: "Dashboard do gestor", guard: "SicoobRoute", role: "gestor_compras", mfaAal2: false, category: "admin", notes: "Gestor Singular." },
  { path: "/gestor/orcamentos", label: "Orçamentos do gestor", guard: "SicoobRoute", role: "gestor_compras", mfaAal2: false, category: "admin" },
  { path: "/gestor/centros-custo", label: "Centros de custo", guard: "SicoobRoute", role: "gestor_compras", mfaAal2: false, category: "admin", notes: "Rateio da verba." },
  { path: "/gestor/campanhas", label: "Campanhas institucionais", guard: "SicoobRoute", role: "gestor_compras", mfaAal2: false, category: "admin", notes: "Campanha sazonal com verba e cronograma." },
  { path: "/gestor/compras", label: "Compras do gestor", guard: "SicoobRoute", role: "gestor_compras", mfaAal2: false, category: "admin" },
  { path: "/gestor/agregados", label: "Pedidos consolidados", guard: "SicoobRoute", role: "gerente_pa", mfaAal2: false, category: "admin" },
  { path: "/gestor/convites", label: "Convites", guard: "SicoobRoute", role: "gestor_compras", mfaAal2: false, category: "admin" },
  { path: "/gestor/aprovacoes", label: "Aprovações do gestor", guard: "SicoobRoute", role: "gerente_pa", mfaAal2: false, category: "admin" },
  { path: "/gestor/delegacoes", label: "Delegação de aprovação", guard: "SicoobRoute", role: "gestor_compras", mfaAal2: false, category: "admin", notes: "SIC-063: o titular delega a aprovação sem passar por supervisor." },
  { path: "/gestor/verbas", label: "Verbas do gestor", guard: "SicoobRoute", role: "gestor_compras", mfaAal2: false, category: "admin", notes: "Gravar verba exige gestor_compras ou administração." },
  { path: "/gestor/metas", label: "Metas", guard: "SicoobRoute", role: "gestor_compras", mfaAal2: false, category: "admin" },
  { path: "/gestor/alertas", label: "Alertas do gestor", guard: "SicoobRoute", role: "gestor_compras", mfaAal2: false, category: "admin" },
  { path: "/gestor/auditoria", label: "Auditoria do gestor", guard: "SicoobRoute", role: "gestor_compras", mfaAal2: false, category: "audit" },
  { path: "/gestor/marketing/artes", label: "Fila de artes do marketing", guard: "SicoobRoute", role: "gestor_compras", mfaAal2: false, category: "admin", notes: "Decisão de arte por competência de marca, separada da alçada financeira (PLB-19/SIC-071)." },
  { path: "/gestor/marketing/competencias", label: "Competência de marca", guard: "SicoobRoute", role: "gestor_compras", mfaAal2: false, category: "admin", notes: "Concessão/revogação de quem decide arte por cooperativa (PLB-19/SIC-071)." },
  { path: "/vendedor/dashboard", label: "Dashboard do vendedor", guard: "SicoobRoute", role: "vendedor", mfaAal2: false, category: "user", notes: "Carteira do vendedor cooperado." },
  { path: "/relatorios/sicoob", label: "Relatórios Sicoob", guard: "SicoobRoute", role: "gestor_compras", mfaAal2: false, category: "admin" },
  { path: "/kpis/sicoob", label: "KPIs Sicoob", guard: "SicoobRoute", role: "gestor_compras", mfaAal2: false, category: "admin" },
  { path: "/sicoob/pedidos", label: "Pedidos Sicoob", guard: "SicoobRoute", role: "vendedor", mfaAal2: false, category: "user" },
  { path: "/sicoob/pedidos/kanban", label: "Kanban de pedidos Sicoob", guard: "SicoobRoute", role: "vendedor", mfaAal2: false, category: "user" },
  { path: "/sicoob/pedidos/:id", label: "Detalhe do pedido Sicoob", guard: "SicoobRoute", role: "vendedor", mfaAal2: false, category: "user" },
  { path: "/sicoob/logistica", label: "Logística Sicoob", guard: "SicoobRoute", role: "gestor_compras", mfaAal2: false, category: "admin" },
  { path: "/sicoob/vendas", label: "Painel de vendas Sicoob", guard: "SicoobRoute", role: "vendedor", mfaAal2: false, category: "user" },

  // ─── Dev / Técnicas (exigem AAL2 + role dev) ──────────────────────────
  { path: "/sicoob/qa/preflight", label: "Pré-flight Sicoob", guard: "DevRoute", role: "dev", mfaAal2: true, category: "ops" },
  { path: "/admin/qa/preflight", label: "Pré-flight técnico", guard: "DevRoute", role: "dev", mfaAal2: true, category: "ops" },
  { path: "/admin/qa/laboratorio", label: "Laboratório de QA", guard: "DevRoute", role: "dev", mfaAal2: true, category: "ops", notes: "Bancada manual de render/viewport e burst de localStorage do DevInfraGate." },
  { path: "/admin/performance", label: "Performance", guard: "DevRoute", role: "dev", mfaAal2: true, rlsHelper: "can_view_telemetry", category: "telemetry" },
  { path: "/admin/seguranca", label: "Segurança", guard: "DevRoute", role: "dev", mfaAal2: true, rlsHelper: "can_view_audit_logs", category: "audit", notes: "admin_audit_log e RLS de baixo nível." },
  { path: "/admin/seguranca-acesso", label: "Acesso & Bots", guard: "DevRoute", role: "dev", mfaAal2: true, rlsHelper: "can_view_audit_logs", category: "audit", notes: "ip_access_control, bot_detection_log, login_attempts." },
  { path: "/admin/seguranca/chaves", label: "Chaves & Secrets (MCP)", guard: "DevRoute", role: "dev", mfaAal2: true, rlsHelper: "is_supervisor_or_above + audit", category: "secrets" },
  { path: "/admin/seguranca/migracao-papeis", label: "Migração de papéis", guard: "DevRoute", role: "dev", mfaAal2: true, rlsHelper: "can_view_audit_logs", category: "audit" },
  { path: "/admin/seguranca/rls", label: "Auditoria RLS", guard: "DevRoute", role: "dev", mfaAal2: true, rlsHelper: "can_view_audit_logs", category: "audit" },
  { path: "/admin/qa/release-evidences", label: "Evidências QA", guard: "DevRoute", role: "dev", mfaAal2: true, category: "ops" },
  { path: "/admin/conexoes", label: "Conexões externas", guard: "DevRoute", role: "dev", mfaAal2: true, rlsHelper: "can_view_connections / can_manage_connections", category: "connections" },
  { path: "/admin/conexoes/status", label: "Status de conexões", guard: "DevRoute", role: "dev", mfaAal2: true, rlsHelper: "can_view_connections", category: "connections" },
  { path: "/admin/telemetria", label: "Telemetria", guard: "DevRoute", role: "dev", mfaAal2: true, rlsHelper: "can_view_telemetry", category: "telemetry" },
  { path: "/admin/external-db", label: "External DB", guard: "DevRoute", role: "dev", mfaAal2: true, rlsHelper: "can_view_telemetry", category: "ops" },
  { path: "/admin/rate-limit", label: "Rate Limit", guard: "DevRoute", role: "dev", mfaAal2: true, rlsHelper: "can_view_telemetry", category: "ops" },
  { path: "/admin/login-attempts", label: "Tentativas de login", guard: "DevRoute", role: "dev", mfaAal2: true, rlsHelper: "can_view_audit_logs", category: "audit" },
  { path: "/admin/workflows", label: "Workflows IA", guard: "DevRoute", role: "dev", mfaAal2: true, category: "ai" },
  { path: "/admin/prompts-ia", label: "Prompts IA", guard: "DevRoute", role: "dev", mfaAal2: true, category: "ai" },
  { path: "/admin/consumo-ia", label: "Consumo de IA", guard: "DevRoute", role: "dev", mfaAal2: true, rlsHelper: "can_view_telemetry", category: "ai" },
  { path: "/admin/rls-denials", label: "Negativas de RLS", guard: "DevRoute", role: "dev", mfaAal2: true, rlsHelper: "can_view_audit_logs", category: "audit" },
  { path: "/admin/auditoria-propriedade", label: "Auditoria de propriedade", guard: "DevRoute", role: "dev", mfaAal2: true, rlsHelper: "can_view_audit_logs", category: "audit" },
  { path: "/admin/validade-precos", label: "Validade de preços", guard: "DevRoute", role: "dev", mfaAal2: true, category: "ops" },
  { path: "/status", label: "Status do sistema", guard: "DevRoute", role: "dev", mfaAal2: true, category: "ops" },
  { path: "/external-db-test", label: "Teste External DB", guard: "DevRoute", role: "dev", mfaAal2: true, category: "ops" },
  { path: "/admin/rbac-rotas", label: "Auditoria RBAC de Rotas", guard: "DevRoute", role: "dev", mfaAal2: true, category: "audit", notes: "Esta página." },
];

/** Resumo agregado para cards de overview. */
export function summarizeRoutes(routes: RbacRouteEntry[] = RBAC_ROUTES) {
  const byRole = { public: 0, authenticated: 0, admin: 0, dev: 0, gestor_compras: 0, gerente_pa: 0, vendedor: 0 } as Record<RouteRole, number>;
  let mfa = 0;
  for (const r of routes) {
    byRole[r.role]++;
    if (r.mfaAal2) mfa++;
  }
  return { total: routes.length, byRole, mfa };
}

/**
 * Validação leve de consistência: rotas dev SEMPRE devem exigir AAL2
 * e usar o guard DevRoute. Retorna lista de inconsistências.
 */
export function findInconsistencies(routes: RbacRouteEntry[] = RBAC_ROUTES): string[] {
  return routes.flatMap(routeInconsistencies);
}

function routeInconsistencies(route: RbacRouteEntry): string[] {
  const issues: string[] = [];
  if (route.role === "dev") {
    if (route.guard !== "DevRoute") {
      issues.push(`${route.path}: role=dev mas guard=${route.guard}`);
    }
    if (!route.mfaAal2) {
      issues.push(`${route.path}: role=dev sem MFA/AAL2`);
    }
  }
  if (route.role === "admin") {
    if (!["AdminRoute", "DevRoute"].includes(route.guard)) {
      issues.push(`${route.path}: role=admin mas guard=${route.guard}`);
    }
    if (!route.mfaAal2) {
      issues.push(`${route.path}: role=admin sem MFA/AAL2`);
    }
  }
  return issues;
}
