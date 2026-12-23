# EDG-26 — `cleanup-notifications` e `process-queue` redundantes/vazias

- Origem: E-mail / notificação (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: nenhum direto; ocupam capacidade e confundem a operação.

## Estado real conferido

**RESOLVIDO — e o problema deixou de ser "redundância": era um cron quebrado.** A medição de 09/12/2026 ("0 jobs citam o slug") ficou obsoleta quando a migration `20261218240000_var102_crons_watchers_e_filas.sql` deu cron real às duas edges:

| Linha | Job | Agenda | Wrapper |
| --- | --- | --- | --- |
| `:110` | `cleanup-notifications` | `23 3 * * 0` (dom 03:23) | `run_cleanup_notifications()` |
| `:114` | `process-queue` | `*/5 * * * *` | `run_process_queue()` |

ambas via `dispatch_internal_edge('<slug>')` → `net.http_post` em `/functions/v1/<slug>`.

**O bug:** o manifesto de autorização continuava com `runtime: "source-only"` para `cleanup-notifications` (`edge-authz-manifest.ts:111`), ou seja declarada como **fonte preservada, não publicada**, e ela **não estava** em `requiredFunctions` de `scripts/ci/verify-supabase-functions-published.mjs`. Resultado: o cron disparava HTTP para uma edge que não sobe, recebia 404, e `net.http_post` **não levanta erro** — o job aparecia verde no `cron.job` enquanto o expurgo semanal nunca rodou.

**Correção aplicada:**

| Arquivo | Mudança |
| --- | --- |
| `scripts/ci/verify-supabase-functions-published.mjs` | `process-queue` e `cleanup-notifications` entram na allowlist (101 publicadas, era 100) |
| `supabase/functions/_shared/edge-authz-manifest.ts:111` | sai `runtime: "source-only"`; a justificativa passa a citar o cron real |
| `supabase/functions/_shared/edge-authz-manifest.ts:117` | sai "sem cron", que era falso |
| `scripts/check-edge-authorization.mjs` | nova seção **4c**: toda edge citada por `dispatch_internal_edge` em alguma migration tem de estar publicada |

**Prova da guarda nova** (rodei com o bug reintroduzido):
`[runtime] cleanup-notifications: agendada por cron (supabase/migrations/20261218240000_var102_crons_watchers_e_filas.sql:83) via dispatch_internal_edge, mas nao esta na allowlist de publicacao`. Com a correção: `Authorization coverage: OK (113/113)` e `Só fonte: 9` (era 10).

## O que falta (auditoria)

Nada no par de edges. **Fica pendente o deploy:** `cleanup-notifications` precisa ser publicada no Supabase para o cron de domingo 03:23 passar a fazer efeito. O caminho é a próxima execução do workflow de publicação com a allowlist nova — NÃO VERIFICADO em produção nesta auditoria (sem token local).

As outras 3 edges do mesmo lote da `var102` (`collections-watcher`, `favorites-watcher`, `comparison-price-watcher`) já estavam publicadas e não têm o defeito.

## Camadas afetadas

- scripts/ci/verify-supabase-functions-published.mjs, scripts/check-edge-authorization.mjs, supabase/functions/_shared/edge-authz-manifest.ts:111,117, supabase/migrations/20261218240000_var102_crons_watchers_e_filas.sql:110,114

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- RESOLVIDO no codigo; falta apenas a publicacao da edge cleanup-notifications no Supabase
