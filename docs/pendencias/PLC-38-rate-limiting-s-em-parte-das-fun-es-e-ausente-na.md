# PLC-38 — Rate limiting só em parte das funções e ausente nas RPCs públicas

- Origem: D. Observabilidade e segurança de borda (Planos de melhorias e correções)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: M
- Impacto no negocio: resta só a decisão sobre as RPCs públicas chamadas fora de Edge Function.

## Estado real conferido

Das 34 funções com `verify_jwt = false` (`supabase/config.toml`), todas as 34 agora têm proteção
contra abuso: 23 via `guardPublicEndpoint`/`publicEndpointBudgets` (`_shared/public-endpoint-guard.ts`
— contador transacional `check_rate_limit`, SECURITY DEFINER, cross-isolate), 1 (`quote-approval`) via
chamada direta a `check_rate_limit` com identificador token+IP (mais preciso que IP sozinho, já que o
risco citado é força bruta de token), 15 via `RateLimiter` em memória (`_shared/rate-limiter.ts`),
1 (`bitrix-sync`) via segredo interno (chamada só entre serviços, não exposta a usuário final),
1 (`migrate-helper`) é lápide 410 inerte que não lê nada, sem custo a limitar. As últimas 5 sem nenhuma
proteção (`seasonal-peak-reminders`, `dispatch-notification-queue`, `connections-auto-test`,
`error-monitor`, `qa-block-monitor`) ganharam `guardPublicEndpoint` nesta correção.

Falta só o item das RPCs públicas chamadas fora de Edge Function (direto do Postgres por quem tem
`anon`/`authenticated`) — a escolha entre limitar no banco (trigger/função que conta chamadas) ou
exigir que todo acesso público passe por Edge primeiro é decisão de arquitetura, não código.

## O que falta (auditoria)

decidir e implementar a proteção das RPCs públicas chamadas fora de Edge Function (limitação no banco
ou obrigar passagem por Edge) — decisão de arquitetura, não código.

## Camadas afetadas

- 

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- NAO INICIADO
- PARCIAL em 2026-12-10: as 34 funções com `verify_jwt=false` já têm proteção contra abuso (5 ganharam
  `guardPublicEndpoint` nesta correção: seasonal-peak-reminders, dispatch-notification-queue,
  connections-auto-test, error-monitor, qa-block-monitor). Falta só decidir a proteção das RPCs
  públicas chamadas fora de Edge Function.

## Remedição 2026-12-17 (verificação própria)

Medicao propria sobre as **26** edges declaradas `public` no `edge-authz-manifest.ts` (o veredito anterior falava de 24 — o manifest cresceu):

| Situação | Qtd | Edges |
|---|---|---|
| Protegidas (`check_rate_limit`, `runBotProtection`, `applyRateLimit`/`RateLimiter` ou teto próprio) | 15 | image-proxy, magic-up-public-share, cnpj-lookup, health-check, get-visitor-info, log-login-attempt, rate-limit-check, categories-api, analyze-logo-colors, visual-search, semantic-search, bi-share-dossier, dropbox-list, quote-approval, kit-public-view |
| Inertes (HTTP 410) | 8 | migrate-helper, quote-public-view, favorites-public-react, comparisons-public-react, collections-public-react, product-webhook, cleanup-novelties, quote-sync |
| Autenticadas via `prepareAuthenticatedCatalogRequest` | 2 | commemorative-dates, materials-api |
| **Sem proteção** | **1** | **pre-login-ip-check** |

`pre-login-ip-check` e a edge chamada **antes de existir sessao** e dispara consulta paga ao `ipwho.is`; era a unica sem teto. Recebeu `check_rate_limit` (20 req / 60 s por IP, bloqueio de 300 s), com fail-open quando o limitador esta fora — quem barra o login e o `password_verification_hook`, nao a resposta desta edge.

### Decisão registrada sobre as RPCs públicas (PostgREST)

Medido no banco: **15** funcoes em `public` com `EXECUTE` para `anon`. Dessas, **7 sao funcoes de trigger** (`inbound_webhook_events_status_do_handler`, `reject_sicoob_invitation_event_mutation`, `set_updated_at_industry_recommendations`, `sicoob_campaigns_touch_updated_at`, `sicoob_guard_reorder_catalog_validity`, `touch_ai_workflow`, `touch_audit_evidence_updated_at`) — o Postgres recusa chama-las fora de um trigger, entao o grant nao abre superficie real.

As 3 RPCs por token (`get_public_favorite_list`, `get_public_favorite_reactions`, `get_sicoob_invitation`) sao `SECURITY DEFINER`, recebem token aleatorio de 32..128 caracteres com indice e expiracao. **Decisão: ficam sem limitador no banco.** Envolver um `STABLE` com contagem de escrita exigiria reescrever as tres funcoes (risco de quebrar compartilhamento de lista e convite) para proteger leitura de baixo custo com token nao adivinhavel — a relacao risco/beneficio e ruim. Se houver abuso medido, a resposta e limitar no PostgREST/WAF, nao no corpo da RPC.
