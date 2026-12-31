# DB-02 — Migrations-esqueleto de dez/2025 (10 tabelas placeholder)

- Origem: Ledger e governança de schema (Banco e migrations)
- Status auditoria: PARCIAL | Prioridade: P3 | Esforco: P
- Impacto no negocio: funcionalidades anunciadas no plano de dez/2025 (feature flags, analytics próprio, sessões em tempo real) nunca saíram do papel; os arquivos só confundem quem audita.

## Estado real conferido

**PARCIAL — a ficha superestimou o problema: 4 das 12 tabelas são funcionais, 8 estão de fato órfãs.** O título fala em "10 tabelas placeholder", mas a pasta `supabase/migrations/2025122810000*.sql` tem **12** arquivos.

| Tabela | Migration | Consumidor real |
| --- | --- | --- |
| `scheduled_reports` | `:2` | **SIM** — `src/hooks/useScheduledReports.ts`, `supabase/functions/send-scheduled-reports/index.ts`, `report-types.ts` (ver DOC-34) |
| `rate_limits` | `:8` | **SIM** — migration `20260416183342`, edge `rate-limit-check/contract.ts`, `AdminSegurancaAcessoPage.tsx` |
| `feature_flags` | `:6` | **SIM** — catálogo de tabelas em `_shared/external-db-config.ts:126` |
| `analytics_events` | `:3` | **SIM** — `_shared/external-db-config.ts:125` |
| `template_versions` | `:10` | não |
| `websocket_sessions` | `:12` | não |
| `cache_entries` | `:5` | não |
| `audit_trail` | `:4` | não (existe `audit_log`, outro nome) |
| `optimization_logs` | `:7` | não |
| `redis_config` | `:9` | não |
| `two_factor_secrets` | `:11` | não |

`quote_versioning` (`:1`) não cria tabela própria — foi o embrião do versionamento de orçamento que hoje vive em `quote_versions` (migration `20260913120001_quote_versioning_atomic_followup.sql`).

**Diagnóstico:** as 4 funcionais provam que a ideia não era só esqueleto. As 8 restantes nunca ganharam leitor, escritor, policy nem tela.

## O que falta (auditoria)

**Decisão pendente (arquitetura, não código):** o que fazer com as 8 órfãs. Duas saídas, ambas com custo:

1. **Arquivar** — mover para `supabase/migrations_archive/` e registrar no `migrations_manifest.json`. Some do schema, zero risco, mas exige migration de `DROP TABLE` em produção (regra 8).
2. **Ativar** — `template_versions` e `two_factor_secrets` têm valor real (versionar template de proposta, guardar segredo TOTP fora de `auth`). `cache_entries`, `redis_config`, `websocket_sessions` e `optimization_logs` são infra de terceiro que o Supabase já resolve; `audit_trail` duplica `audit_log`.

Recomendação do auditor: **arquivar as 6 de infra** (`cache_entries`, `redis_config`, `websocket_sessions`, `optimization_logs`, `audit_trail`, `template_versions`) e **manter `two_factor_secrets`** à espera da feature de 2FA. Nenhuma das 8 tem dados em produção (nunca teve escritor), então o arquivamento é seguro — mas o `DROP` precisa de aprovação do dono por ser DDL em produção.

## Camadas afetadas

- supabase/migrations/20251228100001..0012 (12 arquivos), supabase/functions/_shared/external-db-config.ts:125-126, src/hooks/useScheduledReports.ts, supabase/functions/rate-limit-check/

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- PARCIAL: 4 tabelas funcionais, 8 orfas aguardando decisao de arquivamento (DDL em producao)
