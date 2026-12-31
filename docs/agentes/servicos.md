# Serviços (deploy, domínios, integrações) — referência para agentes

Ler quando for confirmar um deploy, mexer em env var de hospedagem, domínio, CSP ou integração externa.

## Deploy do front — Vercel é o publicador oficial (decidido em 08/11/2026)

Havia dois publicadores declarados para a mesma branch sem decisão registrada; o dono decidiu:
**Vercel** (projeto `brindes-sicoob-v2`, team `promo-brindes-2027`) é o publicador oficial da `main`. Merge em
`main` = deploy automático em produção, **sem esperar o CI** — confirme os checks antes de mergear
(risco real e já registrado: "50 merges com CI vermelha já foram para produção").

| Fonte | O que diz |
|---|---|
| `docs/DEPLOYMENT.md` | registra a decisão oficial |
| GitHub (API) | `homepage: https://brindes-sicoob-v2.vercel.app` |
| `vercel.json` | rewrites de SPA e headers de segurança |
| `supabase/functions/_shared/cors.ts:10,22` | aceita `https://brindes-sicoob-v2.vercel.app` e previews `^https://brindes-sicoob-v2(-[a-z0-9-]+)?\.vercel\.app$` |
| `README.md` > "## 🚢 Deploy" | corrigido no mesmo commit (#234): já descreve Vercel como oficial |

**Lovable Cloud não é mais o publicador.** Continua referenciado em `README.md` e na allowlist de CORS
por histórico do projeto; desativar a integração no dashboard do Lovable é ação do dono (fora do
alcance de qualquer agente via MCP neste repo) — só desative quando confirmar que nada mais depende
dela (previews antigos, por exemplo).

**Nenhum dos 13 workflows publica o front.** Merge em `main` dispara o Vercel direto, não o CI.
"Vercel Agent Review" aparece nos checks como `neutral` por billing desabilitado
(`PENDENCIAS.md:326`).

### Deploy de backend — manual e com confirmação

- **Ordem de publicação de `send-transactional-email`:** esta função mudou de contrato (o cliente
  agora envia só `event_type` + referência; `recipient_email`, `recipient_name`, `data` e `action_url`
  são recusados com 422). Publique a **edge primeiro** e só então o front: na ordem inversa, o front
  novo em produção chama a versão antiga da função durante a janela de deploy e todo envio falha.
- **Edge functions:** `.github/workflows/deploy-sicoob-functions.yml`, só `workflow_dispatch`, input
  `PUBLICAR`, environment `construction`, allowlist de **34 funções** (medida em 02/12/2026 no laço
  `for function_name in` do próprio workflow, que é a lista viva; cresceu a partir das 15 originais + os 6 workers
  de `pg_cron`: `webhook-dispatcher`, `connections-auto-test`, `sicoob-approval-notifications`,
  `process-batch-export`, `send-scheduled-reports`, `connections-health-check`, mais o recebedor de
  webhook externo `webhook-inbound`, `send-notification`, `trends-insights` e, desde 28/11/2026, `quote-sync` (410), `detect-new-device`,
  `kit-ai-builder` e `kit-identity-suggest`). Detalhe em
  `docs/agentes/banco.md`. Nunca `supabase functions deploy` direto.
- **Migrations:** `.github/workflows/apply-sicoob-migrations.yml`, input `APLICAR`, environment
  `construction`. **Proibido** `supabase db push`, `--linked` ou `--include-all`
  (`docs/DEPLOYMENT.md:35-39`).

## Env vars e CSP

- Front (`.env.production.example:3-5`): `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`,
  `VITE_SUPABASE_PROJECT_ID`. Valores reais só no provedor de hospedagem.
- Outras `VITE_*` lidas pelo código: `VITE_SENTRY_DSN`, `VITE_APP_ENCRYPTION_KEY`, `VITE_LOVABLE_PREVIEW`,
  `VITE_ENABLE_DEMO_PAGES`, `VITE_SHOW_DEV_INFRA_MESSAGES`, `VITE_DEV_CONTACT_EMAIL`,
  `VITE_EXTERNAL_DB_URL`, `VITE_CRM_BRIDGE_URL`, `VITE_VAPID_PUBLIC_KEY`.
- `VITE_SICOOB_TEST_USER_PASSWORD` e `VITE_SICOOB_TEST_EMAIL_{PA,SINGULAR,CENTRAL,GESTOR}` **saíram do
  código em 01/12/2026** com o `QuickTestLogin` (etapa 031 de `docs/qa/04-PLANO.md`). Nada mais as lê.
  Se ainda existirem no painel da Vercel, removê-las é ação do dono; não é necessário para fechar a
  brecha de código.
- **Toda `VITE_*` vai para o bundle e é pública.** `VITE_APP_ENCRYPTION_KEY` é `VITE_*` — tratar como
  público, não como segredo.
- **Nunca** colocar chave de servidor na hospedagem do front: `SUPABASE_SERVICE_ROLE_KEY`, `POSTGRES_*`,
  `SUPABASE_JWT_SECRET`, `LOVABLE_API_KEY`, `ELEVENLABS_API_KEY`, `RESEND_API_KEY` e afins são das edge
  functions (`supabase secrets` / dashboard Supabase).
- E2E: `.env.e2e.example` lista `E2E_SUPABASE_*`, `E2E_CLEANUP_TOKEN`, `E2E_CLEANUP_DRY_RUN` e as personas
  (`E2E_USER_*`, `E2E_VIEWER_*`, `E2E_MANAGER_*`, `E2E_ADMIN_*`, `E2E_DEV_*`). O destino é validado por
  `scripts/e2e-target.mjs` — ver `docs/agentes/banco.md`.
- **CSP duplicada:** `vercel.json:43` (headers Vercel) e `public/_headers:1-12` (formato Netlify/Lovable).
  `docs/SECURITY.md:21` manda manter as duas idênticas — hoje **não estão**: `public/_headers` tem
  `X-Frame-Options: SAMEORIGIN` e `X-XSS-Protection` que o `vercel.json` não tem, e o `vercel.json` não
  define o cache de `/assets/*` nem o `no-store` de `/sw.js` que o `_headers` define
  (`public/_headers:14-21`). Mexeu em uma, mexa na outra no mesmo PR.
- CORS das edges: allowlist exata + padrões em `supabase/functions/_shared/cors.ts:4-28` (Vercel do
  projeto, `*.lovable.app`, `*.lovableproject.com`, `promogifts.com.br`, localhost). Adicionar origem é
  mudança de perímetro — entra no PR com justificativa.

## Integrações externas

| Integração | Código | Segredo (nome, nunca o valor) |
|---|---|---|
| **Lovable AI Gateway** (Gemini/GPT — 17 funções: `semantic-search`, `generate-mockup`, `ai-recommendations`, `magic-up-score`, `expert-chat`, `bi-copilot`, `kit-ai-builder`, `comparison-ai-advisor`, `visual-search`…) | `supabase/functions/*` | `LOVABLE_API_KEY` |
| **Sentry** | `src/lib/sentry.ts`, `src/lib/telemetry/structuredLogger.ts` | `VITE_SENTRY_DSN` (público) |
| **ElevenLabs** (TTS + Scribe + voz) | `supabase/functions/elevenlabs-tts/`, `elevenlabs-scribe-token/`, `voice-agent/`; front `src/stores/oracleVoiceBridge.ts` | `ELEVENLABS_API_KEY` |
| **CRM nativo** | `src/services/crmDealsService.ts`, RPC `sync_quote_to_crm` (migration `20261221120000`) | Sem segredo externo: o CRM é o próprio Supabase (`crm_companies`, `crm_deals`, `seller_crm_map`). Vínculo vendedor↔CRM em `/admin/conexoes` > aba CRM |
| **CRM Supabase externo** (Singu V2, espelho de cliente/fornecedor) | `supabase/functions/crm-db-bridge/`, `src/lib/crm-db.ts` | Nomes canônicos `EXTERNAL_CRM_URL`, `EXTERNAL_CRM_SERVICE_ROLE_KEY`, `EXTERNAL_CRM_ANON_KEY`; aceita os aliases `CRM_SUPABASE_URL`/`CRM_SUPABASE_SERVICE_KEY`/`CRM_SUPABASE_ANON_KEY` (`_shared/credentials.ts:40-42`) |
| **Catálogo externo (Promobrind)** | `supabase/functions/external-db-bridge/`, `external-db-inspect/`, `_shared/external-product-contract.ts`, `src/lib/external-db/` | Nomes canônicos `EXTERNAL_PROMOBRIND_URL`, `EXTERNAL_PROMOBRIND_SERVICE_ROLE_KEY`, `EXTERNAL_PROMOBRIND_ANON_KEY`; aliases `EXTERNAL_SUPABASE_URL`/`_SERVICE_ROLE_KEY`/`_SERVICE_KEY`/`_ANON_KEY` (`_shared/credentials.ts:34-39`). No front, só a URL pública `VITE_EXTERNAL_DB_URL`. **Somente leitura imposta em código** |
| **Resend** (e-mail) | `send-transactional-email/`, `process-scheduled-reports/`, `_shared/approval-delivery.ts` | `RESEND_API_KEY`, `NOTIFICATION_FROM_EMAIL`, `PUBLIC_APP_URL` |
| **n8n** | `n8n-product-sync/` | `N8N_PRODUCT_WEBHOOK_SECRET`; `N8N_API_KEY` e `N8N_BASE_URL` só para o autoteste de conexão (`secrets-manager/`) |
| **CNPJa** (consulta de CNPJ) | `supabase/functions/cnpj-lookup/` | `CNPJA_API_KEY`; host `api.cnpja.com` liberado na CSP |
| **VirusTotal** | `supabase/functions/secure-upload/` | `VIRUSTOTAL_API_KEY` |
| **Scanner de malware Sicoob** | `sicoob-document-ingest/` (`inspection.ts`, `scanner.ts`) | `SICOOB_MALWARE_SCANNER_URL`, `SICOOB_MALWARE_SCANNER_TOKEN` |
| **Dropbox** | `supabase/functions/dropbox-list/`, `src/pages/DropboxBrowserPage.tsx` | `DROPBOX_REFRESH_TOKEN` + `DROPBOX_APP_KEY` + `DROPBOX_APP_SECRET` (ou `DROPBOX_ACCESS_TOKEN`), `DROPBOX_ROOT_PATH` |
| **GitHub (pelas edges)** | `github-fix-config/`, `github-credentials-test/` | `GITHUB_PAT` |
| **BI share / dossiê público** | `bi-share-dossier/`, `src/lib/bi/dossierPdfGenerator.ts`, `pptxGenerator.ts` | `BI_SHARE_SECRET` |
| **MCP próprio** | `mcp-server/`, `mcp-keys-{issue,revoke,rotate,update}/`, `src/lib/mcp/` | tabela `mcp_api_keys`; emissão restrita a `is_dev` |
| **Cloudflare** | DNS/WAF em `infra/modules/cloudflare/main.tf`; Stream liberado na CSP | — |
| **Excel / PDF / PPTX / ZIP** | `@e965/xlsx`, `jspdf(+autotable)`, `pptxgenjs` (via `vendor/`), `jszip`, `html2canvas` | — |
| **PWA** | `public/manifest.json`, `public/sw.js`, `offline.html`, `playwright.pwa.config.ts` | — |

- **Chamada a serviço externo passa pelo `CircuitBreaker`** (`src/lib/security/circuit-breaker.ts`,
  ADR `docs/adr/0005-resilience-circuit-breaker.md`) — `CONTRIBUTING.md:101-102`.
- Não há `OPENAI_API_KEY` no código: `api.openai.com` e `generativelanguage.googleapis.com` só aparecem na
  CSP; as chamadas de IA passam pelo `LOVABLE_API_KEY`.
- Secrets declarados e **sem nenhum leitor** (código morto): `MCP_SHARED_SECRET`.
- Tabela completa de secrets, com o que está "preencher": `docs/secrets.md:34-62`. Rotação:
  `docs/RUNBOOKS/CREDENTIAL_ROTATION.md`.

## Runner self-hosted

`infrastructure/github-runner/docker-compose.yml` — imagem `myoung34/github-runner:ubuntu-jammy`, deploy
por **Portainer**, variável obrigatória `RUNNER_TOKEN`. Nenhum workflow versionado hoje usa
`runs-on: self-hosted`; confira antes de supor que um job roda nele.
