# PLC-38 — Rate limiting só em parte das funções e ausente nas RPCs públicas

- Origem: D. Observabilidade e segurança de borda (Planos de melhorias e correções)
- Status auditoria: PARCIAL | Prioridade: P1 | Esforco: M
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
