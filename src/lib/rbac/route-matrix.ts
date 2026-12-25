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
  { path: "/blog", label: "Blog público", guard: "public", role: "public", mfaAal2: false, category: "public" },
  { path: "/blog/:slug", label: "Post do blog público", guard: "public", role: "public", mfaAal2: false, category: "public" },
  { path: "/sso/callback", label: "Callback SSO", guard: "public", role: "public", mfaAal2: false, category: "public" },

  // ADM-13: rotas que existiam no roteador e ficavam fora da matriz.
  { path: "/403", label: "Acesso negado (403)", guard: "public", role: "public", mfaAal2: false, category: "public" },
  { path: "/convite/:token", label: "Aceite de convite Sicoob", guard: "public", role: "public", mfaAal2: false, category: "public" },
  { path: "/demonstracao", label: "Portal de demonstração", guard: "public", role: "public", mfaAal2: false, category: "public", notes: "Montada condicionalmente (modo demonstração)." },
  { path: "/loja-demo", label: "Vitrine de demonstração", guard: "public", role: "public", mfaAal2: false, category: "public", notes: "Montada condicionalmente (modo demonstração)." },
  { path: "/public/colecao/:token", label: "Coleção pública (alias)", guard: "public", role: "public", mfaAal2: false, category: "public" },
  { path: "/public/comparativo/:token", label: "Comparativo público (alias)", guard: "public", role: "public", mfaAal2: false, category: "public" },
  { path: "/public/dossie/:token", label: "Dossiê público (alias)", guard: "public", role: "public", mfaAal2: false, category: "public" },
  { path: "/public/favoritos/:token", label: "Favoritos públicos (alias)", guard: "public", role: "public", mfaAal2: false, category: "public" },
  { path: "/public/kit/:token", label: "Kit público (alias)", guard: "public", role: "public", mfaAal2: false, category: "public" },
  { path: "/public/orcamento/:token/aprovacao", label: "Aprovação pública (alias)", guard: "public", role: "public", mfaAal2: false, category: "public" },
  { path: "/verificacao/:id", label: "Verificação de documento", guard: "public", role: "public", mfaAal2: false, category: "public" },
  { path: "/verificacao", label: "Verificação (sem código)", guard: "public", role: "public", mfaAal2: false, category: "public", notes: "Vive em AuthEntry.tsx, fora do shell autenticado." },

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

  // ADM-13: rotas que existiam no roteador e ficavam fora da matriz.
  { path: "/busca-preco", label: "Busca de preço", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "catalog" },
  { path: "/clientes", label: "Clientes", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/colecoes/:id", label: "Detalhe da coleção", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/configuracoes", label: "Configurações", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/dropbox", label: "Arquivos (Dropbox)", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "catalog" },
  { path: "/ferramentas/bi/comparar", label: "Comparar no BI", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/filtros", label: "Filtros salvos", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/loja", label: "Loja", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "catalog" },
  { path: "/magic-up", label: "Magic Up", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "catalog" },
  { path: "/match", label: "Match de produtos", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "catalog" },
  { path: "/meus-kits", label: "Meus kits", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/meus-orcamentos", label: "Meus orçamentos", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/mockup-generator", label: "Gerador de mockup", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "catalog" },
  { path: "/mockups/historico", label: "Histórico de mockups", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "catalog" },
  { path: "/minhas-skins", label: "Minhas skins", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user", notes: "Tema fica no localStorage do navegador; qualquer usuário autenticado escolhe o seu (ADM-14)." },
  { path: "/montar-kit", label: "Montar kit", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "catalog" },
  { path: "/notificacoes", label: "Notificações", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/novidades", label: "Novidades", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "catalog" },
  { path: "/orcamentos/:id", label: "Detalhe do orçamento", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/orcamentos/:id/editar", label: "Editar orçamento", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/orcamentos/:id/visualizar", label: "Visualizar orçamento", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/orcamentos/dashboard", label: "Dashboard de orçamentos", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/orcamentos/historico-aprovacoes", label: "Histórico de aprovações", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/orcamentos/kanban", label: "Kanban de orçamentos", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/orcamentos/lista", label: "Lista de orçamentos", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/orcamentos/novo", label: "Novo orçamento", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/orcamentos/templates", label: "Modelos de orçamento", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/pedidos", label: "Pedidos", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/pedidos/:id", label: "Detalhe do pedido", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/pedidos/:id/auditoria", label: "Auditoria do pedido", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "audit" },
  { path: "/produto/:id", label: "Detalhe do produto", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "catalog" },
  { path: "/reposicao", label: "Reposições", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/seguranca", label: "Minha segurança", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
  { path: "/simulador", label: "Simulador", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "catalog" },
  { path: "/simulador-precos", label: "Simulador de preços", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "catalog" },

  // ─── Admin (gestão funcional, exige AAL2) ─────────────────────────────
  { path: "/admin/usuarios", label: "Usuários", guard: "AdminRoute", role: "admin", mfaAal2: true, rlsHelper: "is_admin / has_role(_,'admin')", category: "admin" },

  // ADM-13: rotas que existiam no roteador e ficavam fora da matriz.
  { path: "/admin/aprovacoes-desconto", label: "Aprovações de desconto (redireciona)", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin", notes: "Redireciona para /admin/usuarios?tab=discounts." },
  { path: "/admin/usuarios/promover", label: "Promover usuário", guard: "AdminRoute", role: "admin", mfaAal2: true, rlsHelper: "is_admin", category: "admin", notes: "Step-up de segurança aplicado no diálogo." },
  { path: "/admin/frete", label: "Regras de frete", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin", notes: "Tabela fixa de frete por destino (PLB-09), somente leitura enquanto nao houver cotacao real." },
  { path: "/admin/cadastros", label: "Cadastros", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin" },
  { path: "/admin/cadastros/produtos/novo", label: "Cadastrar produto", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin", notes: "Consulta ao catalogo mestre (somente leitura: mantido no Promo Gifts V4 e sincronizado)." },
  { path: "/admin/cadastros/produtos/:id", label: "Editar produto", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin", notes: "Historico de auditoria, duplicar e exportar PDF do catalogo mestre (somente leitura)." },
  { path: "/admin/newsletter", label: "Newsletter", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin" },
  { path: "/admin/campanhas", label: "Campanhas", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin" },
  { path: "/admin/centrais", label: "Centrais", guard: "AdminRoute", role: "admin", mfaAal2: true, rlsHelper: "sicoob_centrais_admin_* (is_admin)", category: "admin" },
  { path: "/admin/singulares", label: "Singulares", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin" },
  { path: "/admin/pas", label: "Postos de Atendimento", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin" },
  { path: "/admin/estrutura-legada", label: "Estrutura legada", guard: "AdminRoute", role: "admin", mfaAal2: true, rlsHelper: "is_supervisor_or_above", category: "admin", notes: "Somente leitura: RPC reconciliar_estrutura_legada compara singulares, pa_singularidades e pontos_atendimento com cooperativas/postos_atendimento." },
  { path: "/admin/evidencia-aceite", label: "Evidência de aceite", guard: "AdminRoute", role: "admin", mfaAal2: true, rlsHelper: "is_admin", category: "admin", notes: "Chave HMAC da evidência de aceite: verificar_evidencia_aprovacao (admin-only) e rotate_quote_approval_evidence_key. Histórico em quote_approval_evidence_key_rotations, deny-all para anon/authenticated." },
  { path: "/admin/cooperativas", label: "Cooperativas", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin" },
  { path: "/admin/parametros-cooperativa", label: "Parâmetros operacionais por cooperativa", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin" },
  { path: "/admin/catalogo-cooperativa", label: "Catálogo e preço por cooperativa", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin" },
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
  { path: "/admin/lixeira", label: "Lixeira", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "ops", notes: "DB-15: soft-delete do ADR 0008 com restauração (RPC listar_orcamentos_excluidos / restaurar_orcamento_excluido)." },
  { path: "/admin/divida-tecnica", label: "Dívida técnica", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "ops", notes: "PLC-20: tendência semanal de tipagem, lint, cobertura, migrations e pendências (sicoob_technical_debt_snapshots)." },
  { path: "/admin/qualidade-catalogo", label: "Qualidade do catálogo", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "catalog", notes: "Contagens reais via varredura paginada do catálogo (ADM-32)." },
  { path: "/admin/qualidade/suites", label: "Execuções de testes", guard: "AdminRoute", role: "admin", mfaAal2: true, rlsHelper: "can_view_telemetry", category: "ops", notes: "Le test_suites_runs (escrita so pela RPC registrar_test_suite_run, service_role)." },
  { path: "/admin/recomendacoes-ramo", label: "Recomendações por ramo", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin", notes: "Curadoria do BI por setor; ADM-39. Leitura em industry_recommendations (RLS de escrita por is_supervisor_or_above)." },
  { path: "/admin/cms", label: "CMS", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin" },
  { path: "/admin/verbas", label: "Verbas", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin" },
  { path: "/admin/remanejamento-verba", label: "Remanejamento de verba", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin", notes: "SIC-027: move saldo livre entre PAs da mesma cooperativa pela RPC remanejar_verba_pa (trilha em sis027_remanejamentos)." },
  { path: "/admin/carteira-vendedor", label: "Carteira do vendedor", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin", notes: "SIC-014: atribui PAs da cooperativa ao vendedor (sicoob_carteira_vendedor); a carteira libera leitura dos pedidos via sic014_actor_is_carteira_of." },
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
  { path: "/gestor/compras/fornecedores", label: "Fila de repasse ao fornecedor", guard: "SicoobRoute", role: "gestor_compras", mfaAal2: false, category: "admin", notes: "PLB-41: pedidos aprovados aguardando aceite do fornecedor." },
  { path: "/gestor/compras/revisoes", label: "Revisões de pedido", guard: "SicoobRoute", role: "gestor_compras", mfaAal2: false, category: "admin", notes: "PLB-39: pedido que volta para revisão depois de aprovado." },
  { path: "/central/painel", label: "Painel da Central", guard: "SicoobRoute", role: "gestor_compras", mfaAal2: false, category: "admin", notes: "SIC-002: consolidado por Singular das Centrais com vínculo ativo; leitura agregada sem PA nem pessoa." },
  { path: "/gestor/ocorrencias", label: "Ocorrências em atraso", guard: "SicoobRoute", role: "gestor_compras", mfaAal2: false, category: "admin", notes: "PLA-T085: ocorrências de avaria, falta e troca com prazo vencido." },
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
  { path: "/admin/validade-precos", label: "Validade de preços", guard: "AdminRoute", role: "admin", mfaAal2: true, rlsHelper: "is_admin()", category: "admin", notes: "Sobrescritas de validade/validade-preco por produto; policies exigem is_admin()." },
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
