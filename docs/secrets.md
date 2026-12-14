# Inventário de segredos e variáveis de ambiente

Inventário originalmente gerado em 2026-09-13. O estado abaixo foi revisado em
2026-10-31 consultando apenas **nomes** de secrets do repositório, nunca valores.
As linhas de status antigas preservadas neste documento são históricas e não
devem ser usadas como estado atual.

## E2E e compliance — configuração vigente em 2026-10-31

Os jobs de PR executam E2E público sem secrets. O E2E autenticado e o teste RLS
com criação/exclusão de personas só podem executar por dispatch na `main`, no
environment `e2e-qa`, após validar a URL e o project ref contra
`E2E_ALLOWED_PROJECT_ID`. O environment precisa ter required reviewers.

| Nome | Local | Estado observado |
|---|---|---|
| `E2E_SUPABASE_URL` | Environment `e2e-qa` | Não aparece na lista de secrets do repositório; secrets de environment não são enumerados pelo conector. |
| `E2E_SUPABASE_PROJECT_ID` | Environment `e2e-qa` | Não aparece na lista de secrets do repositório; confirmar o nome no environment. |
| `E2E_SUPABASE_PUBLISHABLE_KEY` | Environment `e2e-qa` | Não aparece na lista de secrets do repositório; confirmar o nome no environment. |
| `E2E_SUPABASE_SERVICE_ROLE_KEY` | Environment `e2e-qa` | Não aparece na lista de secrets do repositório; confirmar o nome no environment. Nunca usar a chave canônica. |
| `E2E_ALLOWED_PROJECT_ID` | Variável do environment `e2e-qa` | Não observada; definir com o mesmo project ref do QA. O portal canônico e o catálogo mestre são recusados pelo código. |
| `E2E_CLEANUP_DRY_RUN` | Variável do environment `e2e-qa` | O E2E autenticado exige o valor literal `0` para limpar somente as personas/fixtures QA após validar o destino. Localmente, o template mantém simulação (`1`). |
| `E2E_CLEANUP_TOKEN` | Environment `e2e-qa` e Edge Function de QA | Nome aparece como secret do repositório; confirmar que o valor serve somente à função de cleanup do projeto QA. |
| `E2E_USER_*`, `E2E_VIEWER_*`, `E2E_MANAGER_*`, `E2E_ADMIN_*`, `E2E_DEV_*` e TOTP | Environment `e2e-qa` | Nomes aparecem no escopo do repositório; confirmar transferência/duplicação controlada para o environment e uso apenas em QA. |
| `SUPABASE_SERVICE_ROLE_KEY` genérica | Repositório | Nome aparece no repositório, mas não deve ser consumido por testes que escrevem. O workflow RLS agora usa `E2E_SUPABASE_SERVICE_ROLE_KEY`. |

Para executar a suíte remota, configure todos os segredos e a variável no
environment `e2e-qa`, não no escopo geral do repositório. Os jobs autenticados
validam o destino antes de instalar dependências ou acessar o backend. A chave
privilegiada genérica do repositório não é válida para esses jobs.

Não versionar valores, tokens, senhas, URL com credenciais ou screenshots que os revelem. A ausência em secrets de repositório não comprova ausência em secrets de environment.

## Lidos pelas edge functions (`Deno.env.get`)

| Variável | Onde é lida (função) | Configurado em |
|---|---|---|
| `SUPABASE_URL` | várias (client admin) | Supabase (automático) |
| `SUPABASE_SERVICE_ROLE_KEY` | várias (client admin) | Supabase (automático) |
| `SUPABASE_ANON_KEY` | várias | Supabase (automático) |
| `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` | build do frontend | GitHub secret + `.env.production` |
| `EXTERNAL_SUPABASE_URL` / `EXTERNAL_SUPABASE_SERVICE_KEY` | `categories-api`, `external-db-inspect` (catálogo externo) | **preencher** |
| `CRM_SUPABASE_URL` / `CRM_SUPABASE_ANON_KEY` / `CRM_SUPABASE_SERVICE_KEY` | `crm-db-bridge` | **preencher** |
| `BITRIX24_WEBHOOK_URL` | `bitrix-sync` | **preencher** |
| `CNPJA_API_KEY` | `cnpj-lookup` | **preencher** |
| `DROPBOX_ACCESS_TOKEN` | `dropbox-list` | **preencher** |
| `ELEVENLABS_API_KEY` | `elevenlabs-scribe-token`, `elevenlabs-tts` | **preencher** |
| `SCHEDULED_REPORT_FROM` | `send-scheduled-reports`, `process-scheduled-reports`; remetente dos relatórios no formato `Nome <email>` com domínio verificado no Resend. Quando ausente o código usa `Promo Gifts <noreply@promogifts.com.br>` | **configurar nas Edge Functions antes de publicar** |
| `RESEND_API_KEY` | e-mail da fila de aprovações Sicoob e relatórios | **configuração remota ainda não verificada** |
| `NOTIFICATION_FROM_EMAIL` | endereço remetente do Resend na fila de aprovações; somente email, sem nome de exibição | **configuração remota ainda não verificada** |
| `SICOOB_APPROVAL_WORKER_SECRET` | autenticação HTTP dedicada do worker da outbox, sem transmitir a service role | **configuração remota ainda não verificada** |
| `VAPID_PUBLIC_KEY` | `send-notification`; chave publica VAPID (base64url, 65 bytes) que assina o JWT do Web Push. Precisa ser a mesma que o front recebe em `VITE_VAPID_PUBLIC_KEY` - chave diferente faz o servico de push recusar com 401/403 | **configurar nas Edge Functions antes de publicar** |
| `VAPID_PRIVATE_KEY` | `send-notification`; chave privada ES256 correspondente, em base64url, **32 bytes depois de decodificar** (uma chave P-256 exportada no formato DER/ASN.1 e recusada por `importKey('jwk')`). Assina o JWT VAPID; a publica acima e o que o servico de push usa para verificar a assinatura, por isso as duas precisam ser o mesmo par. Sem ela ou sem a publica, nenhum push e enviado e a entrega sai como `skipped` (a notificacao continua em `workspace_notifications`) | **configurar nas Edge Functions antes de publicar** |
| `VAPID_SUBJECT` | `send-notification`; contato exigido pelo RFC 8292 (`mailto:` ou URL). Quando ausente o codigo envia `mailto:suporte@sicoob.com.br` | **configurar nas Edge Functions antes de publicar** |
| `INTERNAL_FUNCTION_SECRET` | `send-notification`, `process-batch-export`, `monthly-health-report` e `connections-auto-test`; autentica chamadas de cron/Edge antes de criar cliente service role | **configurar nas Edge Functions antes de publicar** |
| `WEBHOOK_DISPATCHER_SECRET` | `webhook-dispatcher`; segredo interno dedicado para disparos operacionais e retries | **configurar na Edge Function e no Vault antes de publicar a migration** |
| `VIRUSTOTAL_API_KEY` | scan de upload | **preencher** |
| `GITHUB_PAT` | `github-credentials-test`, `github-fix-config` | **preencher — fine-grained PAT com Contents e Pull requests (read & write); `github-fix-config` prefere o `GITHUB_TOKEN` de `/admin/conexoes`** |
| `LOVABLE_API_KEY` | integração Lovable | **preencher** |
| `N8N_PRODUCT_WEBHOOK_SECRET` / `N8N_QUOTE_WEBHOOK_URL` | integração n8n | **preencher** |
| `SALESPRO_WEBHOOK_URL` | integração SalesPro | **preencher** |
| `QUOTE_SYNC_API_KEY` | sync de orçamento | **preencher** |
| `BI_SHARE_SECRET` | `bi-share-dossier` | **⛔ preencher ANTES do deploy** — sem este secret a função retorna 503 para todas as requisições. Deve ser gerado com pelo menos 32 bytes aleatórios (`openssl rand -base64 32`). Não reutilizar `SUPABASE_SERVICE_ROLE_KEY`: a separação é intencional (evita que tokens HMAC públicos compartilhem a chave administrativa). Links assinados antes do provisionamento (enquanto o fallback estava ativo) deixam de ser válidos — reemitir se necessário. |
| `WEBHOOK_HMAC_SECRET` | validação de assinatura de webhook | **preencher** (usado também em `ci.yml`) |
| `E2E_CLEANUP_TOKEN` | `e2e-cleanup` | **GitHub secret — pendente (etapa 03)** |
| `E2E_CLEANUP_ALLOWED_EMAILS` / `_RATE_LIMIT_MAX` / `_RATE_LIMIT_WINDOW_SECONDS` | `e2e-cleanup` (guarda-corpo) | **preencher** |
| `TEST_USER_EMAIL` / `TEST_USER_PASSWORD` / `TEST_ADMIN_JWT` | testes internos | **preencher** |
| `SICOOB_TEST_EMAIL_CENTRAL` / `_GESTOR` / `_PA` / `_SINGULAR` / `SICOOB_TEST_USER_PASSWORD` | simulação de papéis Sicoob em CI | **preencher** |
| `PUBLIC_APP_URL` | geração de links públicos | **preencher** |
| `VITE_CRM_BRIDGE_URL` / `VITE_EXTERNAL_DB_URL` | build (aponta para bridges) | **preencher** |
| `ALLOW_HTTP_FETCH` | flag de dev (permite fetch não-HTTPS) | **confirmar que é `false`/ausente em produção** |
| `LOG_CREDENTIAL_RESOLUTION` / `LOG_CRM_BRIDGE_VERBOSE` | flags de debug | **confirmar desligadas em produção** |

O agendamento da outbox exige ainda dois segredos no Supabase Vault:
`sicoob_project_url` (URL base HTTPS do projeto) e
`sicoob_approval_worker_secret` (o mesmo valor de
`SICOOB_APPROVAL_WORKER_SECRET`). Sem ambos, o job permanece inerte, registra
um aviso e não realiza chamadas externas.

As quatro funções internas acima exigem o mesmo
`INTERNAL_FUNCTION_SECRET` no ambiente das Edge Functions e o cabeçalho
`x-sicoob-internal-secret` em cada chamada de cron ou de outra função. Sem o
segredo, elas respondem `503`; com credencial ausente ou inválida, respondem
`401`. O valor deve ser aleatório, exclusivo deste ambiente e nunca pode ser
enviado ao navegador ou versionado no repositório.

Os crons de exportações e de conexões usam a cópia desse valor no Vault com o nome
`sicoob_internal_function_secret`; os dois nomes devem conter exatamente o
mesmo segredo. A URL usada por esse cron é `sicoob_project_url`, também no
Vault. Sem os dois valores, o job apenas registra aviso e não faz chamada HTTP.

O trigger de eventos comerciais e o retry de entregas do webhook leem
`sicoob_project_url` e `webhook_dispatcher_secret` do Vault. O valor de
`webhook_dispatcher_secret` deve ser idêntico ao secret de Edge
`WEBHOOK_DISPATCHER_SECRET`, aleatório, exclusivo deste ambiente e com 32–512
caracteres. A migration `20261029213000_secure_webhook_dispatcher_callers.sql`
falha fechada: sem URL ou segredo válidos, o trigger não envia e o retry retorna
`webhook_dispatcher_not_configured`. Não gravar o valor em migration, cron,
GitHub, cliente web ou relatório.

A evidência da assinatura pública exige o segredo
`quote_approval_evidence_hmac` no Supabase Vault, com pelo menos 32 caracteres
aleatórios. A chave não deve ser colocada em variáveis `VITE_*` nem no
repositório. Sem ela, respostas assinadas falham de forma fechada e a transação
do orçamento é revertida.

Para rotacionar, crie primeiro um segredo novo com nome versionado
`quote_approval_evidence_hmac_vN` e pelo menos 32 caracteres, depois invoque
`rotate_quote_approval_evidence_key()` por uma operação administrativa
confiável. As chaves antigas não podem ser apagadas enquanto existirem
assinaturas que as referenciem, pois são necessárias para verificar o histórico.

## Lidos pelo GitHub Actions (`secrets.*`)

| Variável | Workflow | Status |
|---|---|---|
| `E2E_USER_EMAIL` / `E2E_USER_PASSWORD` | `e2e-qa` | ✅ nomes observados em secrets do repositório; confirmar uso exclusivo de contas QA no environment protegido |
| `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD` | `e2e-qa` | ✅ nomes observados em secrets do repositório; confirmar uso exclusivo de contas QA no environment protegido |
| `SUPABASE_SERVICE_ROLE_KEY` | jobs de leitura | ✅ nome observado no repositório; não usar em jobs com escrita/cleanup |
| `SUPABASE_DB_URL` | `migration-ledger-drift.yml`, `apply-sicoob-migrations.yml` | ✅ configurado no repositório; uso de escrita restrito ao environment `construction` e à `main` protegida. O workflow de escrita exige banco `postgres`, porta `5432`, `sslmode=require` ou `verify-full` e host direto `db.cfmzkthhgliqelozlmwu.supabase.co` ou session pooler oficial com usuário `postgres.cfmzkthhgliqelozlmwu` |
| `RLS_TEST_USER_A_EMAIL` / `_PASSWORD` | fluxo legado | histórico; não requerido pelo job RLS isolado atual |
| `RLS_TEST_USER_B_EMAIL` / `_PASSWORD` | fluxo legado | histórico; não requerido pelo job RLS isolado atual |
| `RLS_TEST_PRIVATE_QUOTE_B_ID` | fluxo legado | histórico; não requerido pelo job RLS isolado atual |
| `VITE_SUPABASE_URL` | `ci.yml`, `security-compliance.yml` | verificar se está presente |
| `LHCI_GITHUB_APP_TOKEN` | `lighthouse.yml` | verificar |
| `GITHUB_TOKEN` | vários (automático do Actions) | automático, não precisa configurar |

## Como usar isto

1. As linhas marcadas ❌ são bloqueio confirmado — configurar antes de mesclar qualquer PR.
2. As linhas "preencher" precisam que alguém com acesso ao Supabase Dashboard e às
   integrações confirme se o secret já existe (nomes diferentes?) ou se está faltando.
3. Depois de preenchido, um script (`scripts/check-secrets-inventory.mjs`, a criar)
   pode comparar este arquivo contra o `grep` acima e falhar o CI se aparecer uma
   variável nova sem documentação — fecha o ciclo para isso não precisar ser
   redescoberto lendo log de CI de novo.
