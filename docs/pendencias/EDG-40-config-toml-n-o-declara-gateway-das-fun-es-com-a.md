# EDG-40 — `config.toml` não declara gateway das funções com autenticação própria

- Origem: Segurança / auth (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: parceiros e clientes MCP sem JWT do Supabase podem ser barrados antes do código.

## Estado real conferido

Todas as funções com autenticação própria (segredo interno, HMAC, JWT validado no handler) já têm `verify_jwt = false`/`true` explícito e comentado em supabase/config.toml (ex.: linhas 33-41, 116-134, 162-167), cada entrada justificada com o incidente que corrigiu (401 em cron, etc.). Cruzando os handlers que usam `internal-service-auth`/segredo interno (supabase/functions/*/index.ts) contra as declarações do config.toml não sobrou nenhum sem entrada, e o gate `scripts/check-edge-authorization.mjs` cobra essa prova no CI.

## O que falta (auditoria)

nada.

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
- FECHADO/RESOLVIDO em 2026-12-10 (triagem automatizada dos itens P2/P3 restantes, verificado por leitura de codigo e grep): Todas as funções com autenticação própria (segredo interno, HMAC, JWT validado no handler) já têm `verify_jwt = false`/`true` explícito e comentado em supabase/config.toml (ex.: linhas 33-41, 116-134, 162-167), cada entrada justificada com o incidente que corrigiu (401 em cron, etc.). Cruzando os handlers que usam `internal-service-auth`/segredo interno (supabase/functions/*/index.ts) contra as declarações do config.toml não sobrou nenhum sem entrada, e o gate `scripts/check-edge-authorization.mjs` cobra essa prova no CI.
