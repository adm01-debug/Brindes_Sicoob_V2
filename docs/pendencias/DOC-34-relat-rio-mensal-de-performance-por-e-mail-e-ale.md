# DOC-34 — Relatório mensal de performance por e-mail e alertas por SMS

- Origem: Tema E — Observabilidade, SLO, SLA, DR, Go-Live, flags (Documentação funcional)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: M
- Impacto no negocio: a gestão não recebe o relatório mensal prometido.

## Estado real conferido

**RESOLVIDO.** O relatório mensal tem agendamento, envio por e-mail e alerta crítico.

| Lacuna da ficha | Estado real |
| --- | --- |
| "agendar" | migration `20261122180000` cria o job `scheduled-reports-worker` (`:41` URL da função, `:58` comentário do job); URL e segredo vêm do Vault a cada execução, não ficam no SQL |
| "enviar por e-mail (Resend)" | `monthly-health-report/index.ts:151` — `apiKey: Deno.env.get("RESEND_API_KEY")`; `send-scheduled-reports` consome `scheduled_reports` e atualiza o envio |
| "canal de alerta crítico" | `sicoob-approval-notifications` + a fila `dispatch-notification-queue` (ver DOC-27), com fuso de São Paulo |

**Duplicidade já resolvida:** `process-scheduled-reports` fazia o mesmo trabalho de `send-scheduled-reports`; a migration
`20261202013000` (`:20-21`) documenta a consolidação. Uma implementação, um cron.

## O que falta (auditoria)

Nada. Agendamento, envio e alerta existem; a duplicata de worker foi consolidada.

## Camadas afetadas

- supabase/functions/send-scheduled-reports/index.ts, supabase/migrations/20261122180000_schedule_scheduled_reports_worker.sql:41,58, supabase/functions/monthly-health-report/index.ts:151, supabase/functions/process-scheduled-reports

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- RESOLVIDO
