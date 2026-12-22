# FE-061 — Alertas de queda de preço sem agendamento

- Origem: 6. Favoritos e coleções (Frontend núcleo)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: P
- Impacto no negocio: o vendedor nao era avisado de que um produto favoritado ficou mais barato.

## Estado real conferido (22/12/2026)

IMPLEMENTADO por EDG-41 e VAR-102 (fichas antigas desta auditoria ficaram para tras).

- Agendamento: `supabase/migrations/20261218240000_var102_crons_watchers_e_filas.sql` cria `dispatch_internal_edge` (autenticada com `sicoob_internal_function_secret` do Vault) e agenda no `pg_cron`: `comparison-price-watcher` (04:17), `favorites-watcher` (05:37) e `collections-watcher` (05:47), alem de `process-queue` a cada 5 min. A migration `20261201220000_agenda_watchers_de_preco.sql` (EDG-41) define o despachante `dispatch_sicoob_price_watchers`.
- Geracao: `supabase/functions/favorites-watcher/index.ts` (e os irmaos `collections-watcher` e `comparison-price-watcher`) detectam queda >= 5% e inserem em `workspace_notifications` com `category: "favorites"`, `action_url: "/favoritos?filter=drops"` e dedupe de 24 h por `incident_key`.
- Exibicao: o sino usa `useNotifications` -> `useWorkspaceNotifications`, que le exatamente `workspace_notifications` (in-app). A acao `action_url` leva a lista de favoritos ja filtrada por quedas.

## O que faltava (auditoria)

agendar no `pg_cron` ou em outro scheduler e exibir as notificacoes geradas.

## Camadas afetadas

- `supabase/migrations/20261201220000_agenda_watchers_de_preco.sql`
- `supabase/migrations/20261218240000_var102_crons_watchers_e_filas.sql`
- `supabase/functions/{favorites,collections,comparison-price}-watcher/index.ts`
- `src/hooks/useNotifications.ts` / `src/hooks/useWorkspaceNotifications.ts`

## Criterio de aceite

- os tres watchers rodam por cron diario.
- a queda de preco gera notificacao no sino do usuario, com link para `/favoritos?filter=drops`.

## Estado final

IMPLEMENTADO (cron em migration versionada; exibicao no sino existente). A execucao real em producao depende da aplicacao da migration VAR-102 pelo caminho oficial.
