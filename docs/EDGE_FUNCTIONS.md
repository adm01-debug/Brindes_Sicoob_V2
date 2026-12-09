# Edge Functions — Referência histórica

> Este inventário de 2026-04-17 cobre 50 funções e não representa mais o conjunto ativo. A fonte de verdade para as 106 funções versionadas é [`supabase/functions/_shared/edge-authz-manifest.ts`](../supabase/functions/_shared/edge-authz-manifest.ts), verificada pelo gate `check-edge-authorization`.

## Convenções

- **Auth**: `JWT` (verifica via `Authorization: Bearer`), `Public` (sem auth — webhook ou view pública), `Service` (cron ou Edge interna, com `INTERNAL_FUNCTION_SECRET` no cabeçalho `x-sicoob-internal-secret` antes de criar cliente `service_role`)
- **CORS**: `Restrita` (allowlist em `_shared/cors.ts`) ou `Pública` (nenhuma função usa hoje; `get-visitor-info` também usa a allowlist)
- **Validação**: `Zod` (schema), `Manual` (checks ad-hoc), `N/A` (sem body)
- **Rate Limit**: `RPC check_rate_limit` (DB) ou `RateLimiter` (in-memory) ou `Não`

## Tabela de endpoints

| Função | Auth | CORS | Validação | Rate Limit | Descrição |
|---|---|---|---|---|---|
| `ai-recommendations` | Public | Restrita | Zod | DB | Recomendações de produtos via Lovable AI |
| `analyze-logo-colors` | JWT | Restrita | Zod | RateLimiter | Extrai paleta de cores dominante de um logo |
| `bitrix-sync` | JWT | Restrita | Zod | Não | Sincroniza orçamento ↔ Bitrix24 CRM |
| `categories-api` | JWT | Restrita | Zod | Não | CRUD de categorias do catálogo externo |
| `cleanup-notifications` | Service | Restrita | N/A | Não | Job pg_cron — apaga notificações > 90d lidas |
| `cleanup-novelties` | Public | Restrita | N/A | Não | Inerte: responde 410 — despublicada em 01/12 (source-only, EDG-08) |
| `cnpj-lookup` | JWT | Restrita | Zod | RateLimiter | Consulta CNPJ via CNPJa API |
| `commemorative-dates` | JWT | Restrita | Zod | Não | Lista datas comemorativas para campanhas |
| `crm-db-bridge` | Public | Restrita | Zod | RateLimiter | Ponte para Supabase secundário (CRM) |
| `detect-new-device` | JWT | Restrita | Zod | DB | Marca dispositivos novos no login |
| `dropbox-list` | JWT | Restrita | Zod | RateLimiter | Lista arquivos de pasta Dropbox |
| `elevenlabs-scribe-token` | JWT | Restrita | N/A | RateLimiter | Token efêmero para STT em tempo real |
| `elevenlabs-tts` | JWT | Restrita | Zod | RateLimiter | Síntese de voz |
| `expert-chat` | JWT | Restrita | Zod | DB (ai) | Chat com IA especialista (Lovable AI) |
| `external-db-bridge` | JWT | Restrita | Zod | DB | Ponte para banco Promobrind (catálogo) |
| `external-db-inspect` | Public | Restrita | Zod | Não | Inspeção de schemas externos (debug) |
| `generate-ad-image` | JWT | Restrita | Zod | DB (ai) | Gera imagem publicitária (Magic Up) |
| `generate-ad-prompt` | JWT | Restrita | Zod | DB (ai) | Gera prompt para campanha |
| `generate-mockup` | JWT | Restrita | Zod | DB (ai) | Mockup via Gemini 2.5 Pro |
| `generate-mockup-nanobanana` | JWT | Restrita | Zod | DB (ai) | Stub 410 legado — consolidado em `generate-mockup` (source-only, EDG-04) |
| `generate-product-seo` | JWT | Restrita | Zod | DB (ai) | Gera meta description SEO |
| `get-visitor-info` | Public | Restrita | N/A | RPC check_rate_limit (30/min por IP, via `runBotProtection`) | IP/cidade/país do visitante; consumido por `src/lib/visitorInfo.ts` (login, geo-bloqueio, IPs permitidos) |
| `github-fix-config` | JWT | Restrita | N/A | Não | Tool dev (dev + aal2) — `check` confere tsconfig.node.json/build:dev; `open_pr` abre PR de correção em branch nova (nunca na padrão). Botões em /admin/conexoes |
| `health-check` | Public | Restrita | N/A | Não | Liveness probe |
| `image-proxy` | Public | Restrita | URL allowlist | RateLimiter | Proxy anti-hotlink p/ imagens externas |
| `kit-public-view` | Public | Restrita | Zod (token) | RateLimiter | Visualização pública de kit |
| `log-login-attempt` | Public | Restrita | Zod | DB | Loga tentativas de login (brute-force) |
| `manage-users` | JWT (admin) | Restrita | Zod | Não | CRUD de usuários (admin only) |
| `materials-api` | JWT | Restrita | Zod | Não | CRUD de materiais do catálogo |
| `process-queue` | Service | Restrita | N/A | Não | Sem cron (medido 09/12/2026): só limpa notificações lidas e conta `scheduled_notifications` pendentes. Quem entrega a fila é `dispatch-notification-queue` (cron `notification-queue-dispatch`, 5 min) |
| `process-scheduled-reports` | JWT (dono) / Service | Restrita | Manual (`report_id`) | RPC `check_rate_limit` | "Enviar agora" por id (JWT do dono do agendamento); com segredo interno roda o lote dos vencidos. Sem cron: o job `scheduled-reports-worker` chama `send-scheduled-reports` |
| `product-webhook` | Public | Restrita | N/A | Não | Inerte: responde 410 — despublicada em 01/12 (source-only, EDG-08) |
| `quote-public-view` | Public | Restrita | N/A | Não | Inerte: responde 410 — despublicada em 01/12 (source-only, EDG-08) |
| `quote-sync` | JWT | Restrita | Zod | Não | Sync de orçamento (interno) |
| `rate-limit-check` | Public | Restrita | Zod | RPC check_rate_limit (`request_rate_limits`, durável; fail-open) | Consulta de limite por IP (login 20, api 100, ai 20, approval 5 por min); IP por `cf-connecting-ip` > `x-real-ip` > `x-forwarded-for`; proteção de UX/anti-rajada no front, NÃO substitui a proteção de força bruta do Supabase Auth; consumido por `src/lib/rateLimitCheck.ts` no login |
| `semantic-search` | JWT | Restrita | Zod | DB (search) | Busca semântica via pg_trgm + IA |
| `send-digest` | Service | Restrita | N/A | Não | Job pg_cron — digest diário |
| `send-notification` | JWT | Restrita | Zod | Não | Dispara notificação workspace |
| `send-scheduled-reports` | Service | Restrita | N/A | Não | Job pg_cron `scheduled-reports-worker` (*/10) — envia os relatórios vencidos |
| `send-transactional-email` | JWT | Restrita | Zod | RateLimiter | Email transacional |
| `sync-quote-bitrix` | JWT | Restrita | Zod | Não | Botão "Sincronizar com CRM" do orçamento (`/orcamentos/:id`) → n8n/Bitrix24; só orçamento enviado/aprovado; responsável por `seller_bitrix_map`; POST assinado com HMAC se `N8N_QUOTE_WEBHOOK_SECRET`; sem fila nem cron (reenvio manual) |
| `tests` | Service | Restrita | N/A | Não | Smoke tests |
| `trends-insights` | JWT | Restrita | Zod | DB (ai) | Insights de tendências do mercado |
| `validate-access` | JWT | Restrita | Zod | DB | Valida permissões de feature/recurso |
| `verify-email` | Public | Restrita | Zod | DB | Verificação de email no signup |
| `visual-search` | JWT | Restrita | Zod | DB (ai) | Busca visual por similaridade |
| `voice-agent` | JWT | Restrita | Zod | DB (ai) | Agente de voz multimodal |
| `webauthn` | JWT | Restrita | N/A | DB | Passkeys: emite desafio de uso ?nico e verifica assinatura (registro e login) |
| `webhook-dispatcher` | Segredo interno dedicado (teste/replay: supervisor) | Restrita | Zod | Não | Despacha webhooks para terceiros: `outbound_webhooks` (log em `webhook_deliveries`) e destinos de notificação `webhook_configs` (log em `webhook_logs`; teste com `test_mode` + `test_config_id`) |

## Helpers compartilhados

Localizados em `supabase/functions/_shared/`:

- **`cors.ts`** — `getCorsHeaders(req)` (allowlist) e `publicCorsHeaders` (legacy `*`, deprecado; `get-visitor-info` já não o usa)
- **`zod-validate.ts`** — `parseBodyWithSchema(req, schema, corsHeaders)` + schemas reutilizáveis (`uuidSchema`, `emailSchema`, `tokenSchema`, etc.)
- **`rate-limiter.ts`** — `RateLimiter` in-memory com presets (`ai`, `search`, `approval`)
- **`bot-protection.ts`** — `runBotProtection(req, opts)` — UA check + rate-limit por IP + log em `bot_detection_log`
- **`auth.ts`** — `requireAuth(req)` — extrai JWT e retorna usuário autenticado

## Padrões obrigatórios

1. **Sempre** importar CORS de `_shared/cors.ts` — nunca declarar inline.
2. **Sempre** validar entrada com Zod quando há body/query parameters.
3. **Sempre** retornar `corsHeaders` em **todas** as respostas (200 e erros).
4. **Sempre** registrar erros com `console.error` (capturado pelo Logflare).
5. **Nunca** expor stack traces ou mensagens internas — retornar mensagem genérica + log do detalhe.
6. **Nunca** confiar em `service_role` em endpoints públicos sem rate-limit + bot protection.

## Como testar

```bash
# Via Supabase tools (preferencial)
curl_edge_functions(path="/cnpj-lookup", method="POST", body='{"cnpj":"00000000000000"}')

# Via shell local (precisa do anon key do .env)
curl -X POST "$VITE_SUPABASE_URL/functions/v1/cnpj-lookup" \
  -H "Authorization: Bearer $VITE_SUPABASE_PUBLISHABLE_KEY" \
  -H "Content-Type: application/json" \
  -d '{"cnpj":"00000000000000"}'
```
