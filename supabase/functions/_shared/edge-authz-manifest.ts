/**
 * Manifest SSOT — Authorization requirements per Edge Function
 * --------------------------------------------------------------
 * Cada edge function deployada deve aparecer aqui com sua categoria
 * de autorização. Este manifest é a fonte de verdade consumida pelo
 * gate de CI (`scripts/check-edge-authorization.mjs`) e pelos testes
 * de bypass (`tests/security/edge-authz-bypass.test.ts`).
 *
 * Categorias:
 *   - "public":          chamável sem autenticação (rotas públicas por token,
 *                        webhooks com assinatura, health, image-proxy etc.).
 *   - "authenticated":   exige JWT válido, qualquer role (incl. agente).
 *   - "supervisor":      exige role >= supervisor (admin/dev).
 *   - "dev":             exige role dev.
 *   - "service":         só pode ser chamada server-to-server (cron / outra edge),
 *                        validando segredo interno dedicado antes do service_role.
 *   - "scoped":          autenticação custom (token/HMAC/scope MCP) — validada
 *                        in-function com lógica própria.
 *
 * Política: TODA edge nova precisa ser adicionada aqui no mesmo PR
 * que cria a função. O gate CI falha se houver função em
 * `supabase/functions/<name>/index.ts` ausente do manifest.
 */
export type AuthzCategory =
  | "public"
  | "authenticated"
  | "supervisor"
  | "dev"
  | "service"
  | "scoped";

export interface AuthzEntry {
  /** Categoria principal */
  category: AuthzCategory;
  /** Comentário curto explicando a decisão */
  rationale: string;
  /**
   * Mecanismo de enforcement. Default = "shared-authorize" (helper SSOT).
   * "custom" = implementação própria legítima (validação inline de
   * has_role, scope MCP, HMAC, etc.) — exige rationale claro.
   */
  enforcedBy?: "shared-authorize" | "custom";
  /** Se true, o teste de bypass anon é dispensado */
  skipAnonBypassTest?: boolean;
  /** Se true, o teste de bypass authenticated é dispensado */
  skipAuthBypassTest?: boolean;
  /** Presença esperada no runtime canônico; o padrão é deployed. */
  runtime?: "deployed" | "source-only";
  /**
   * Contrato explícito do gateway. Quando omitido, o publicador canônico usa
   * `false`, preservando o runtime atual; a autorização continua obrigatória
   * no handler conforme a categoria declarada acima.
   */
  gatewayVerifyJwt?: boolean;
}

export const EDGE_AUTHZ_MANIFEST: Record<string, AuthzEntry> = {
  // ---------------- Públicas por design ----------------
  "migrate-helper": { category: "public", rationale: "Função desativada: retorna somente HTTP 410, sem acesso a ambiente ou banco", enforcedBy: "shared-authorize", runtime: "source-only" },
  "kit-public-view": { category: "public", rationale: "Visualização de kit por token público" },
  "quote-public-view": { category: "public", rationale: "Endpoint legado inerte: retorna 410 sem acessar dados, credenciais ou rede; despublicado em 01/12", enforcedBy: "shared-authorize", runtime: "source-only" },
  "favorites-public-react": { category: "public", rationale: "Reactions anônimas em lista pública" },
  "comparisons-public-react": { category: "public", rationale: "Reactions em comparação pública" },
  "collections-public-react": { category: "public", rationale: "Reactions em coleção pública" },
  "image-proxy": { category: "public", rationale: "Proxy de imagens (anti-hotlink CDN externos)" },
  "magic-up-public-share": {
    category: "public",
    rationale: "Imagem do Magic Up compartilhada por share_token (PLC-52): token, expiração e status são validados no handler, sem JWT",
    enforcedBy: "custom",
    gatewayVerifyJwt: false,
  },
  "cnpj-lookup": { category: "public", rationale: "Lookup CNPJ via API pública" },
  "health-check": { category: "public", rationale: "Liveness sem dependências internas para uptime monitors", gatewayVerifyJwt: false },
  "system-healthcheck": { category: "dev", rationale: "Diagnóstico global revela topologia e latência internas" },
  "migration-health-check": { category: "dev", rationale: "Metadados administrativos restritos a desenvolvedor" },
  "get-visitor-info": { category: "public", rationale: "IP/cidade/país do visitante vindos do proxy (restrição por IP, geo-bloqueio); rate limit PLC-38" },
  "verify-email": {
    category: "authenticated",
    rationale: "Endpoint legado inerte; confirmação ocorre somente pelo fluxo assinado do Supabase Auth",
    gatewayVerifyJwt: true,
    enforcedBy: "shared-authorize",
    runtime: "source-only",
  },
  "log-login-attempt": { category: "public", rationale: "Telemetria de login (anti-bruteforce)" },
  "auth-integrity-check": { category: "dev", rationale: "Diagnóstico de login de contas de teste (Pré-flight QA); dev + aal2, só leitura" },
  "rate-limit-check": { category: "public", rationale: "Consulta de limite por IP antes do login (pré-sessão); contagem durável via RPC check_rate_limit, fail-open" },
  "pre-login-ip-check": { category: "public", rationale: "DOC-05: coleta o IP real pré-sessão e grava veredito para o password_verification_hook consultar; fail-open na resposta ao cliente, fail-closed no hook do servidor" },
  "commemorative-dates": { category: "public", rationale: "Calendário público" },
  "categories-api": { category: "public", rationale: "Catálogo de categorias público" },
  "materials-api": { category: "public", rationale: "Catálogo de materiais público" },
  "analyze-logo-colors": { category: "public", rationale: "Extração de cores via foto pública" },
  "visual-search": { category: "public", rationale: "Busca por imagem (anônima)" },
  "semantic-search": { category: "public", rationale: "Busca semântica (anônima)" },
  "webauthn": { category: "authenticated", rationale: "Emite desafio e verifica assinatura da passkey do próprio usuário (userId vem do JWT; desafio de uso ?nico no servidor)" },
  "detect-new-device": { category: "authenticated", rationale: "Registra o dispositivo do próprio usuário (userId do corpo = JWT)", gatewayVerifyJwt: false },
  "bi-share-dossier": { category: "public", rationale: "Dossiê compartilhado por token" },
  "dropbox-list": { category: "public", rationale: "Listagem pública de arquivos curados" },
  "quote-approval": {
    category: "public",
    rationale: "Aprovação/assinatura de orçamento pelo cliente via token público (quote_approval_tokens) + rate limit",
    enforcedBy: "custom",
    skipAnonBypassTest: true,
  },

  // ---------------- Webhooks (assinatura própria) ----------------
  "webhook-inbound": { category: "scoped", rationale: "HMAC-SHA256 inline" },
  "webhook-dispatcher": { category: "scoped", rationale: "Disparo interno com segredo; teste/replay exigem supervisor", enforcedBy: "custom" },
  "product-webhook": { category: "public", rationale: "Endpoint inerte: retorna 410, sem acesso a dados ou segredos; despublicado em 01/12", enforcedBy: "shared-authorize", runtime: "source-only" },

  // ---------------- Cron / service-to-service ----------------
  // EDG-26: a medicao de 09/12 ("0 jobs citam o slug") deixou de valer quando a
  // migration 20261218240000_var102 deu cron real a esta edge
  // (job `cleanup-notifications`, `23 3 * * 0`), via `run_cleanup_notifications()`
  // -> `dispatch_internal_edge('cleanup-notifications', ...)`. Com runtime
  // "source-only" o cron HTTP batia em 404 toda semana.
  "cleanup-notifications": { category: "service", rationale: "Expurgo semanal (`23 3 * * 0`) de notificacoes antigas via run_cleanup_notifications() -> dispatch_internal_edge. Precisa estar publicada: despublicada, o http_post do cron recebia 404 toda semana sem falhar (EDG-26)", enforcedBy: "shared-authorize" },
  "outbound-event-worker": { category: "service", rationale: "EDG-18: drena outbound_event_queue para o webhook-dispatcher; chamada pela cron `outbound-event-worker`, autenticada por requireInternalService. Nao deve ser chamavel por usuario", enforcedBy: "shared-authorize" },
  "sincronizar-cadastros-externos": { category: "service", rationale: "pg_cron 04:20 - espelha fornecedor/transportadora do Singu V2 e colaborador do Dep. Pessoal V3 (DAT-01/DAT-02)" },
  "cleanup-novelties": { category: "public", rationale: "Função inerte: responde 410 sem acessar dados ou segredos; despublicado em 01/12", enforcedBy: "shared-authorize", runtime: "source-only" },
  "collections-watcher": { category: "service", rationale: "pg_cron — price drop watcher" },
  "favorites-watcher": { category: "service", rationale: "pg_cron — price drop watcher" },
  "comparison-price-watcher": { category: "service", rationale: "pg_cron — price drop watcher" },
  // EDG-26: "sem cron" tambem ficou obsoleto\-\- a migration 20261218240000_var102
  // agenda `process-queue` a cada 5 min (`*/5 * * * *`) via run_process_queue().
  "process-queue": { category: "service", rationale: "Despachante da fila `scheduled_notifications`; cron `process-queue` a cada 5 min (migration 20261218240000_var102) via run_process_queue() -> dispatch_internal_edge. Nao e fila de jobs: conta pendentes e dispara o expurgo" },
  "process-scheduled-reports": {
    category: "authenticated",
    rationale: "\"Enviar agora\" por id: JWT do dono do agendamento (posse provada via RLS antes do service_role; sem cron, o job pg_cron aponta para send-scheduled-reports). Com x-sicoob-internal-secret roda o lote dos vencidos",
  },
  "monthly-health-report": { category: "service", rationale: "Relatório mensal protegido por segredo interno dedicado", enforcedBy: "custom" },
  "process-batch-export": { category: "service", rationale: "Processamento de exportações protegido por segredo interno dedicado", enforcedBy: "custom" },
  "send-scheduled-reports": { category: "service", rationale: "pg_cron (scheduled-reports-worker, */10) — envio em lote dos relatórios vencidos" },
  "dispatch-notification-queue": { category: "service", rationale: "pg_cron — despacha Não Perturbe e resumo diário", enforcedBy: "custom" },
  "send-digest": { category: "service", rationale: "pg_cron — digest semanal" },
  "quote-followup-reminders": { category: "service", rationale: "pg_cron — followup orçamentos" },
  "seasonal-peak-reminders": { category: "service", rationale: "pg_cron diário — aviso de pico sazonal do cliente" },
  "send-notification": { category: "service", rationale: "Disparo interno entre edges protegido por segredo dedicado", enforcedBy: "custom" },
  "connections-health-check": { category: "service", rationale: "pg_cron — health connections" },
  "connections-auto-test": { category: "service", rationale: "pg_cron — auto-test connections" },
  "connections-hub-audit": { category: "dev", rationale: "Auditoria administrativa autenticada por papel dev" },
  "ownership-audit": {
    category: "service",
    rationale: "pg_cron diário -- auditoria órfãos; o botão manual da UI (DOC-30) entra como dev",
    enforcedBy: "custom",
  },
  "sicoob-approval-notifications": {
    category: "service",
    rationale: "Worker periódico da outbox de aprovações; autentica com segredo dedicado e usa a service role somente no banco",
    enforcedBy: "custom",
    skipAnonBypassTest: true,
  },
  "recheck-file-scans": {
    category: "service",
    rationale: "EDG-34: cron `recheck-file-scans` — consulta o veredito da análise do VirusTotal e move para quarentena o arquivo detectado depois do upload",
    enforcedBy: "custom",
    skipAnonBypassTest: true,
  },
  "inbound-webhook-processor": {
    category: "service",
    rationale: "EDG-17: cron `inbound-webhook-processor` — reivindica eventos de `inbound_webhook_events` com lease, roteia e entrega ao webhook-dispatcher por segredo interno",
    enforcedBy: "custom",
    skipAnonBypassTest: true,
  },

  // ---------------- Authenticated (qualquer user logado) ----------------
  "admin-audit-hook": {
    category: "authenticated",
    rationale: "Registra eventos de auditoria do usuário logado (valida JWT via auth.getUser inline)",
    enforcedBy: "custom",
  },
  "ai-recommendations": { category: "authenticated", rationale: "Recomendações IA do user logado" },
  "ai-workflow-step": { category: "authenticated", rationale: "Executa uma etapa do canvas Workflows IA (ADM-31) do user logado" },
  "elevenlabs-scribe-token": { category: "authenticated", rationale: "Token TTS do user" },
  "elevenlabs-tts": { category: "authenticated", rationale: "TTS do user" },
  "expert-chat": {
    category: "authenticated",
    rationale: "Chat IA do user; valida JWT dentro do handler para aceitar publishable keys",
    enforcedBy: "custom",
    gatewayVerifyJwt: false,
  },
  "external-db-bridge": {
    category: "authenticated",
    rationale: "Bridge para BD externo; valida JWT e RBAC dentro do handler para aceitar publishable keys",
    enforcedBy: "custom",
    gatewayVerifyJwt: false,
  },
  "sicoob-reorder": {
    category: "authenticated",
    rationale: "Revalida usuário, pedido e catálogo antes de chamar a RPC interna de recompra",
    enforcedBy: "custom",
    gatewayVerifyJwt: true,
  },
  "sicoob-kit-quote": {
    category: "authenticated",
    rationale: "Revalida usuário, composição, estoque, preço e personalização antes de chamar a RPC interna de orçamento do kit",
    enforcedBy: "custom",
    gatewayVerifyJwt: true,
  },
  "quote-price-attestation": {
    category: "authenticated",
    rationale: "Revalida usuário e preços do catálogo antes de liberar o salvamento atômico do orçamento",
    enforcedBy: "custom",
    gatewayVerifyJwt: true,
  },
  "sicoob-artwork-register": {
    category: "authenticated",
    rationale: "Substituida por SIC-072: sicoob-document-ingest aceita artwork/artwork_pdf, inspeciona assinatura e exige parecer limpo do scanner; a arte nao usa mais esta edge (0 chamadores no produto); fonte preservada, fora do runtime",
    enforcedBy: "custom",
    gatewayVerifyJwt: true,
    runtime: "source-only",
  },
  "sicoob-document-ingest": {
    category: "authenticated",
    rationale: "Valida JWT e escopo do pedido antes de inspecionar, escanear e promover documentos privados",
    enforcedBy: "custom",
    gatewayVerifyJwt: true,
  },
  "generate-ad-image": { category: "authenticated", rationale: "Magic Up Ads do user" },
  "generate-ad-prompt": { category: "authenticated", rationale: "Magic Up Ads do user" },
  "generate-mockup": { category: "authenticated", rationale: "Mockup IA do user" },
  "generate-mockup-nanobanana": { category: "authenticated", rationale: "Stub 410 legado consolidado em generate-mockup; fonte preservada, fora do runtime", enforcedBy: "shared-authorize", runtime: "source-only" },
  "generate-product-seo": { category: "authenticated", rationale: "SEO de produto do user" },
  "kit-ai-builder": { category: "authenticated", rationale: "Kit IA do user", gatewayVerifyJwt: false },
  "kit-identity-suggest": { category: "authenticated", rationale: "Sugestão visual do user", gatewayVerifyJwt: false },
  "magic-up-score": { category: "authenticated", rationale: "Scoring criativo do user" },
  "voice-agent": { category: "authenticated", rationale: "Voice agent do user" },
  "trends-insights": { category: "authenticated", rationale: "Insights do BI" },
  "comparison-ai-advisor": { category: "authenticated", rationale: "Conselheiro IA na comparação" },
  "market-intelligence-insights": { category: "supervisor", rationale: "BI global: faturamento/pedidos/conversao de toda a plataforma, agregado com service role (ignora RLS) — so supervisor/dev", enforcedBy: "shared-authorize" },
  "bi-copilot": { category: "authenticated", rationale: "BI copilot" },
  "send-transactional-email": { category: "authenticated", rationale: "Envio de e-mail trans (user logado)" },
  "send-newsletter": { category: "supervisor", rationale: "Disparo de campanha para a lista de assinantes (ADM-03) — so admin/supervisor, com teto por hora" },
  "step-up-verify": { category: "authenticated", rationale: "MFA step-up — quem está fazendo" },
  "validate-access": { category: "authenticated", rationale: "Validação de acesso pós-login" },
  "force-global-logout": { category: "authenticated", rationale: "Logout global do próprio user" },
  "secure-upload": { category: "authenticated", rationale: "Upload com scan VirusTotal anti-malware — exige JWT (uso de SERVICE_ROLE_KEY interno; auditoria em file_scan_logs com user_id obrigatório)" },

  // ---------------- Supervisor (admin) ----------------
  "manage-users": { category: "supervisor", rationale: "Gestão de usuários via has_role inline", enforcedBy: "custom" },
  "block-ip-temporarily": { category: "supervisor", rationale: "Bloqueio de IP — has_role inline", enforcedBy: "custom" },
  "ownership-repair": { category: "supervisor", rationale: "Reparo de órfãos com autorização central e validação adicional na RPC", enforcedBy: "shared-authorize" },
  "sicoob-approval-reconciliation": { category: "supervisor", rationale: "Reconciliação auditada de notificações incertas ou falhas", enforcedBy: "shared-authorize", gatewayVerifyJwt: true },
  "error-monitor": { category: "supervisor", rationale: "Monitoramento de erros e alertas de sistema; cron usa x-internal-secret, humano exige supervisor (QA-62)", enforcedBy: "shared-authorize" },
  "external-connections-sync": { category: "supervisor", rationale: "Sincroniza credenciais externas por uma fronteira administrativa autenticada", enforcedBy: "shared-authorize", gatewayVerifyJwt: true },

  // ---------------- Dev-only ----------------
  "secrets-manager": { category: "dev", rationale: "is_dev() inline check", enforcedBy: "custom" },
  "connection-tester": { category: "dev", rationale: "is_dev() inline check", enforcedBy: "custom" },
  "github-credentials-test": { category: "dev", rationale: "is_dev() inline check", enforcedBy: "custom" },
  "github-fix-config": { category: "dev", rationale: "Confere config do repo e abre PR de correção via PAT (botões em /admin/conexoes); dev + aal2, nunca escreve na branch padrão", enforcedBy: "shared-authorize" },
  "external-db-inspect": { category: "dev", rationale: "Inspeção de metadados do catálogo restrita a dev", enforcedBy: "shared-authorize" },
  "rls-audit": { category: "dev", rationale: "Auditoria via usuário dev ou service_role com alvo administrativo explícito", enforcedBy: "shared-authorize" },
  "rls-integration-tests": { category: "dev", rationale: "Testes RLS — dev/cron only", enforcedBy: "custom" },
  "rls-matrix-export": { category: "dev", rationale: "Export matriz — has_role inline", enforcedBy: "custom" },
  "e2e-cleanup": { category: "scoped", rationale: "Cleanup E2E — segredo dedicado, allowlist, rate limit e escopo por usuário", enforcedBy: "custom" },
  "full-op-diagnostics": { category: "dev", rationale: "Diagnóstico — has_role(dev) inline", enforcedBy: "custom" },
  "mcp-keys-issue": { category: "dev", rationale: "MCP keys — has_role(dev) + step-up token", enforcedBy: "custom" },
  "mcp-keys-revoke": { category: "dev", rationale: "MCP keys — has_role(dev) inline", enforcedBy: "custom" },
  "mcp-keys-rotate": { category: "dev", rationale: "MCP keys — has_role(dev) + step-up token", enforcedBy: "custom" },
  "mcp-keys-update": { category: "dev", rationale: "MCP keys — has_role(dev) inline", enforcedBy: "custom" },
  "e2e-auth-test": { category: "dev", rationale: "Teste de fluxo auth preservado como fonte local; não publicado no runtime canônico", enforcedBy: "shared-authorize", runtime: "source-only" },
  "get-app-logs": { category: "dev", rationale: "Acesso a logs estruturados via console dev", enforcedBy: "shared-authorize" },
  "qa-block-monitor": { category: "dev", rationale: "Vigia de bloqueios de QA (erros, RLS, telemetria parada): cron usa x-sicoob-internal-secret, humano exige dev (botão Verificar agora em /admin/telemetria); fora da allowlist de deploy até o dono publicar", enforcedBy: "shared-authorize" },
  "sicoob-seed": { category: "dev", rationale: "Seed da topologia fixa de teste Sicoob (botão em /admin/qa/preflight); exige dev + aal2 e senha injetada no ambiente", enforcedBy: "shared-authorize" },
  "sicoob-seed-qa": { category: "dev", rationale: "Seed QA do módulo Sicoob; exige dev e senha injetada no ambiente", enforcedBy: "shared-authorize" },
  "sicoob-seed-debug": { category: "dev", rationale: "Diagnóstico sanitizado preservado como fonte local; não publicado no runtime canônico", enforcedBy: "shared-authorize", runtime: "source-only" },

  // ---------------- Scoped (auth custom) ----------------
  "mcp-server": { category: "scoped", rationale: "Token MCP com escopos read/write/admin", enforcedBy: "custom" },
  "crm-db-bridge": {
    category: "scoped",
    rationale: "JWT + RBAC custom interno; `?op=ping` responde saúde agregada sem sessão",
    enforcedBy: "custom",
    gatewayVerifyJwt: false,
  },
};
