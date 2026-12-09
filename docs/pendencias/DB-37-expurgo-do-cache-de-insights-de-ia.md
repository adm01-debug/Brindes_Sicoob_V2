# DB-37 — Expurgo do cache de insights de IA

- Origem: IA (Banco e migrations)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: nenhum, após a migration abaixo aplicada em produção.

## Estado real conferido (09/12/2026)

IMPLEMENTADO. `public.ai_insights_cache` (migration `20260418131950`) já tinha `expires_at` e índice sobre
a coluna; faltava o job. Migration `20261209260000_expurgo_cache_insights_ia.sql` agenda
`expurgo-cache-insights-ia` (03:41 UTC diário, `DELETE ... WHERE expires_at < now()`), mesmo padrão de
`20261127190000_prune_cron_job_run_details.sql`. Entrada na allowlist de aplicação
(`scripts/db/apply-sicoob-migrations.mjs`) no mesmo PR.

## O que falta (auditoria)

aplicar a migration em produção (dispatch `APLICAR` depois do merge).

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
- FECHADO em 09/12/2026 (código/migration); falta só a aplicação em produção via
  `apply-sicoob-migrations.yml`.
