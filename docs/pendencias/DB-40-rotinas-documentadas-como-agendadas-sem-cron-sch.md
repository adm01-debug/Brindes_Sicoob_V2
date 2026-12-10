# DB-40 — Rotinas documentadas como agendadas sem `cron.schedule`

- Origem: Cron/jobs (Banco e migrations)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: P
- Impacto no negocio: baixo — os itens de maior impacto (relatórios, follow-up, resumo) já funcionam.

## Estado real conferido (09/12/2026)

7 dos 9 itens originais já têm migration de agendamento (mesma evidência de EDG-41):
`process-scheduled-reports`/`send-scheduled-reports`, `quote-followup-reminders`, watchers de preço,
`send-digest` (ver EDG-22), `monthly-health-report`, `ownership-audit`. **Restam genuinamente abertos:**
`connections-health-check` — não encontrei migration que o agende (`EDG-45`/`20261207260000` agenda
`health-check`, função diferente, não `connections-health-check`); e a limpeza do legado
`supabase/cron/cron-config.sql` (3 jobs, script manual fora de `supabase/migrations/`, já documentado
corretamente como "manual" em `mapa-repo.md`/`banco.md` — remover é decisão de limpeza, não bug) e de
`cleanup-novelties` (já 410 em produção, falta só a despublicação real — mesmo bloqueio de EDG-32/EDG-55).

## O que falta (auditoria)

agendar `connections-health-check` (migration nova); decidir se apaga `supabase/cron/cron-config.sql`
(e atualizar as 2 referências em `docs/agentes/`); despublicar `cleanup-novelties` quando EDG-32 resolver.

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
- PARCIAL em 09/12/2026: 7 de 9 resolvidos (ver acima). Restam `connections-health-check` e a limpeza de
  2 itens legados.
