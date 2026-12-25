# Anexo F: Matriz das edge functions

> Anexo da [auditoria técnica rumo ao 10/10](../AUDITORIA_10_10_2026-11-28.md). Código lido em `a2432e87e` (25/12/2026); comparação com a edição de 28/11 (`ab8d28aa59`). Gerado só por leitura: nada foi corrigido. **NÃO VERIFICADO** = sem como medir, com o motivo. "Função" ou "edge" é edge function; "RPC" é função do banco chamável pela API; "retrato" é a coleta do banco publicada na branch `contexto` (25/12, 06:49 UTC).

---

## As 113 funções, uma a uma

Gerada por script a partir do código e do `config.toml`, e revisada à mão nas notas. Legenda:
- **Cat.**: auth = autenticada, pub = pública, serv = interna, sup = supervisor, esc = escopo próprio, dev. `°` = só no código (*source-only*).
- **JWT**: `verify_jwt` no `config.toml` / publicado em 21/12 (`—` = não declarado ou não publicado).
- **Allow**: na lista de deploy. **SR**: usa a chave mestra.
- **Limite**: D = durável (banco), M = memória, IP = conta por IP que o cliente pode forjar, — = nenhum.
- **CORS**: L = lista, `*` = aberto. **Erro**: S = devolve mensagem interna (por padrão de texto).
- **Notas**: IDOR (id do corpo sem conferir dono), SSRF e escrita em banco externo só aparecem quando há algo; vazio = nada encontrado.

| Função | Cat. | JWT | Allow | Login no código | SR | Limite | CORS | Erro | Notas |
|---|---|---|---|---|---|---|---|---|---|
| admin-audit-hook | auth | — / false | S | JWT | S | — | L | S | trilha forjável (evento livre) |
| ai-recommendations | auth | — / false | S | JWT | — | D+M | L | S |  |
| ai-workflow-step | auth | — / — | S | JWT | — | M | L | — | fora do ar (teto de 100) |
| analyze-logo-colors | pub | — / false | S | JWT | — | D | L | S | SSRF: filtrado, com os furos do filtro comum |
| auth-integrity-check | dev | — / false | S | authorize dev+aal2 | S | — | L | S | não confere conta ativa |
| bi-copilot | auth | — / false | S | JWT | — | M | L | — |  |
| bi-share-dossier | pub | — / false | S | JWT | S | D | L | S | **IDOR** `clientId`; link sem revogação |
| block-ip-temporarily | sup | — / false | S | JWT, papel | S | — | L | S | sem aal2; `.single()` falha com 2 papéis |
| categories-api | pub | — / false | S | **nenhum** | — | D | L | S | lê catálogo externo |
| cleanup-notifications | serv° | false / false | N | segredo interno | S | D | L | S |  |
| cleanup-novelties | pub° | — / — | N | — | — | — | — | — | inerte (410) |
| cnpj-lookup | pub | — / false | S | JWT | — | M | L | S | consulta API externa fixa |
| collections-public-react | pub | — / false | S | **nenhum** | S | IP | `*` | S | token de link |
| collections-watcher | serv | false / false | S | segredo interno | S | D | L | S |  |
| commemorative-dates | pub | — / false | S | catálogo+JWT | — | M | L | S | login no porteiro do catálogo |
| comparison-ai-advisor | auth | — / false | S | JWT | — | M | L | — |  |
| comparison-price-watcher | serv | false / false | S | segredo interno | S | D | L | S |  |
| comparisons-public-react | pub | — / false | S | **nenhum** | S | IP | `*` | S | token de link |
| connection-tester | dev | — / false | S | JWT, papel | S | — | L | S | SSRF: fetch cru no testador (só dev); sem aal2 |
| connections-auto-test | serv | false / false | S | segredo interno | S | D | L | S | usa o mesmo testador |
| connections-health-check | serv | false / false | S | segredo interno, papel | S | D | L | S |  |
| connections-hub-audit | dev | — / false | S | authorize dev | S | — | L | S | não confere conta ativa |
| crm-db-bridge | esc | false / false | S | JWT, papel | S | D | L | S | **escreve no CRM externo** (dev/admin), sem aal2 |
| detect-new-device | auth | false / false | S | authorize | S | D | L | S | id conferido com o JWT |
| dispatch-notification-queue | serv | false / false | S | segredo interno | S | D | `*` | S |  |
| dropbox-list | pub | — / false | S | **nenhum** | — | D | L | S | **lista pasta livre sem login** |
| e2e-auth-test | dev° | — / — | N | — | — | — | — | — | inerte (410) |
| e2e-cleanup | esc | false / false | N | HMAC/token | S | D | `*` | S | publicada em versão de 28/09 |
| elevenlabs-scribe-token | auth | — / false | S | JWT | — | D | L | S |  |
| elevenlabs-tts | auth | — / false | S | JWT | — | D | L | S |  |
| error-monitor | sup | false / — | S | segredo interno, authorize supervisor | S | D | `*` | S | fora do ar (teto de 100) |
| expert-chat | auth | false / false | S | JWT | S | D+M | L | S | `clientId` restrito à supervisão; acesso registrado |
| external-connections-sync | sup | true / true | S | authorize supervisor | S | — | L | — | sem aal2 |
| external-db-bridge | auth | false / false | S | authorize agente | S | D | L | S | **`creds_health` sem login**; escrita externa travada |
| external-db-inspect | dev | — / false | S | authorize dev | — | D | L | S | só leitura |
| favorites-public-react | pub | — / false | S | **nenhum** | S | IP | `*` | S | token de link |
| favorites-watcher | serv | false / false | S | segredo interno | S | D | L | S |  |
| force-global-logout | auth | — / false | S | JWT, papel | S | — | L | S | **não revoga sessão**; sem aal2 |
| full-op-diagnostics | dev | — / false | S | JWT, papel dev | S | — | L | S |  |
| generate-ad-image | auth | — / false | S | JWT | — | D | L | S |  |
| generate-ad-prompt | auth | — / false | S | JWT | — | D | L | S |  |
| generate-mockup | auth | — / false | S | JWT | S | D | L | S |  |
| generate-mockup-nanobanana | auth° | — / — | N | — | — | — | — | — | inerte (410) |
| generate-product-seo | auth | — / false | S | JWT | — | D | L | S |  |
| get-app-logs | dev | — / false | S | authorize dev | S | — | L | — |  |
| get-visitor-info | pub | — / false | S | **nenhum** | — | D | L | — | envia IP a terceiro |
| github-credentials-test | dev | — / false | S | JWT, papel | S | — | L | S |  |
| github-fix-config | dev | — / false | S | authorize dev+aal2 | S | — | L | S |  |
| health-check | pub | false / false | S | **nenhum** | — | D | L | — |  |
| image-proxy | pub | — / false | S | **nenhum** | — | D | L | — | SSRF: lista de destinos; segue redirecionamento; passa sem Referer |
| inbound-webhook-processor | serv | false / — | S | segredo interno | S | — | L | S | fora do ar (teto de 100) |
| kit-ai-builder | auth | false / false | S | JWT | — | D | L | S |  |
| kit-identity-suggest | auth | false / false | S | JWT | — | D | L | — |  |
| kit-public-view | pub | — / false | S | **nenhum** | S | D | `*` | — | token de link |
| log-login-attempt | pub | — / false | S | JWT só p/ sucesso | S | M | L | — | falha anônima trava conta alheia |
| magic-up-public-share | pub | false / — | S | **nenhum** | S | IP | `*` | — | fora do ar; token de link |
| magic-up-score | auth | — / false | S | JWT | — | D | L | S |  |
| manage-users | sup | — / false | S | JWT, aal2, papel sup | S | — | L | S | **trava de dev só na 1ª linha de papel**; aal2 parcial |
| market-intelligence-insights | sup | — / false | S | authorize supervisor | S | — | L | S |  |
| materials-api | pub | — / false | S | catálogo+JWT | — | M | L | S | login no porteiro do catálogo |
| mcp-keys-issue | dev | — / false | S | JWT, papel dev | S | M | L | S | step-up contornável; sem aal2 |
| mcp-keys-revoke | dev | — / false | S | JWT, papel dev | S | M | L | S | sem aal2 |
| mcp-keys-rotate | dev | — / false | S | JWT, papel dev | S | — | L | S | sem aal2 |
| mcp-keys-update | dev | — / false | S | JWT, papel dev | S | M | L | S | sem aal2 |
| mcp-server | esc | false / false | S | chave MCP | S | — | L | S | chave própria (hash); identidade em variável global |
| migrate-helper | pub° | false / — | N | — | — | — | — | — | inerte (410); **incidente de 16/08 a 11/09** |
| migration-health-check | dev | — / false | S | authorize dev | S | — | L | — | não confere conta ativa |
| monthly-health-report | serv | false / false | S | segredo interno, papel | S | D | `*` | S |  |
| ownership-audit | serv | false / false | S | segredo interno, authorize dev | S | D | L | S |  |
| ownership-repair | sup | — / false | S | authorize supervisor | S | — | L | S | sem aal2 |
| pre-login-ip-check | pub | false / — | S | **nenhum** | S | D | L | S | fora do ar; hook nega sem ela |
| process-batch-export | serv | false / false | S | segredo interno | S | D | `*` | S | `xlsx@0.18.5` (só escrita) |
| process-queue | serv | false / false | S | segredo interno | S | D | `*` | S |  |
| process-scheduled-reports | auth | false / false | S | segredo interno, authorize, papel | S | D | L | — | não confere conta ativa |
| product-webhook | pub° | — / — | N | — | — | — | — | — | inerte (410) |
| qa-block-monitor | dev | false / — | S | segredo interno, authorize dev | S | D | L | S | fora do ar (teto de 100) |
| quote-approval | pub | false / false | S | **nenhum** | S | D+M | L | — | limite por IP e token; resposta sem custo |
| quote-followup-reminders | serv | false / false | S | segredo interno | S | D | `*` | S |  |
| quote-price-attestation | auth | true / — | N | catálogo+JWT | S | — | L | S | **nunca publicada** e fora da lista |
| quote-public-view | pub° | — / — | N | — | — | — | L | — | inerte (410) |
| rate-limit-check | pub | — / false | S | **nenhum** | S | D | L | S | só conta por IP; libera se o banco falhar |
| rls-audit | dev | — / false | S | authorize dev | S | — | L | S | grava em produção |
| rls-integration-tests | dev | — / false | S | JWT, papel | S | — | L | S | grava em produção |
| rls-matrix-export | dev | — / false | S | JWT, papel | S | — | L | S |  |
| seasonal-peak-reminders | serv | false / false | S | segredo interno, papel | S | D | L | — |  |
| secrets-manager | dev | — / false | S | JWT, aal2, papel | S | M | L | S | aal2 parcial |
| secure-upload | auth | — / false | S | JWT | S | — | L | S | tipo e pasta do cliente; antivírus falha aberto |
| semantic-search | pub | — / false | S | JWT | S | D+M | L | S | exige login apesar da categoria |
| send-digest | serv | false / false | S | segredo interno | S | D | L | — |  |
| send-newsletter | sup | — / — | S | authorize supervisor | S | D | L | S | fora do ar (teto de 100) |
| send-notification | serv | false / false | S | segredo interno | S | D | L | S |  |
| send-scheduled-reports | serv | false / false | S | segredo interno, papel | S | D | `*` | — |  |
| send-transactional-email | auth | — / false | S | authorize | S | D | L | — | destinatário resolvido no servidor; não confere conta ativa |
| sicoob-approval-notifications | serv | false / false | S | segredo próprio | S | D | `*` | — | segredo próprio, comparação simples |
| sicoob-approval-reconciliation | sup | true / true | S | authorize supervisor | S | — | L | — |  |
| sicoob-artwork-register | auth° | true / true | N | JWT | S | — | L | S | publicada, só no código |
| sicoob-document-ingest | auth | true / true | S | JWT | S | — | L | S | bom exemplo de upload |
| sicoob-kit-quote | auth | true / true | S | JWT | S | — | L | S | autor vem do JWT |
| sicoob-reorder | auth | true / true | S | JWT | S | — | L | S | autor vem do JWT |
| sicoob-seed | dev | — / false | S | authorize dev+aal2 | S | — | L | S | cria contas em produção |
| sicoob-seed-debug | dev° | — / — | N | — | — | — | — | — | inerte (410) |
| sicoob-seed-qa | dev | — / false | S | authorize dev | S | — | `*` | S | **cria admin de teste em produção**, sem aal2 |
| sincronizar-cadastros-externos | serv | false / false | N | segredo interno | S | D | L | — | lê CRM externo, grava só nos espelhos; publicada em 06/12 |
| step-up-verify | auth | — / false | S | JWT, papel dev | S | — | L | S | RPCs de base abertas a logado |
| system-healthcheck | dev | — / false | S | authorize dev | S | — | L | S |  |
| trends-insights | auth | — / false | S | JWT | S | D+M | L | S |  |
| validate-access | auth | — / false | S | JWT | S | — | L | S | lista de IP usa cabeçalho forjável |
| verify-email | auth° | true / true | N | — | — | — | L | — | inerte (410) |
| visual-search | pub | — / false | S | JWT | S | D+M | L | S | exige login apesar da categoria |
| voice-agent | auth | — / false | S | JWT | — | D | L | S |  |
| webauthn | auth | — / — | S | authorize | S | — | L | — | fora do ar; não confere conta ativa |
| webhook-dispatcher | esc | false / false | S | segredo interno, authorize supervisor | S | D | L | S | SSRF: filtrado, segue redirecionamento |
| webhook-inbound | esc | false / false | S | HMAC/token | S | D | `*` | S | HMAC sem anti-repetição |

**Totais:** auth 33, pub 25, dev 23, serv 19, sup 8, esc 5; 10 só no código; 100 na lista de deploy (28/11: 22); 82 com chave mestra; 16 com CORS `*`. `config.toml` ainda declara `quote-sync`, que não existe mais. Publicadas sem código no repositório: `bitrix-sync`, `quote-sync`, `sync-quote-bitrix` (despublicar). Só 7 publicadas têm `verify_jwt` ligado, e o `config.toml` e o manifesto se contradizem sobre o padrão quando a função não declara: declarar em todas.
