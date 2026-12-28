# QA-63 — Gates de observabilidade documentados que não existem ou não rodam

- Origem: N. Observabilidade e alertas (Testes, CI e infraestrutura)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: P
- Impacto no negocio: a rastreabilidade de ponta a ponta prometida para diagnóstico de incidentes pode se perder sem aviso.

## Estado real conferido

CONFERIDO NO CODIGO

## O que falta (auditoria)

ligar o script de Request-Id, criar o gate do cliente e o cron, e corrigir o documento.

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

- **PRONTO (23/12/2026).** Os tres itens que a auditoria apontou estao fechados.

| Item pedido | Estado | Evidencia |
|---|---|---|
| Ligar o script de Request-Id | FEITO | `scripts/check-edge-request-id-propagation.mjs`, agora roda **na CI** (step "Gates estaticos" do `ci.yml`, QA-49) |
| Criar o gate do cliente | FEITO | `scripts/check-client-logging.mjs` — 32 telas de rota critica emitem log estruturado; tambem na CI |
| Cron | JA EXISTIA | `check-edge-functions-health.mjs` roda em `edge-published-drift.yml:77`, agendado `0 5 * * *` (`:9-10`) |
| Corrigir o documento | FEITO | `docs/OBSERVABILITY.md` descreve o estado real |

O alerta de webhooks tambem nao era promessa vazia: `supabase/migrations/20261207280000_qa63_alerta_de_webhooks.sql:75-79`
agenda `sicoob-webhook-health` em `*/15 * * * *`, chamando `check_webhook_delivery_health()`, que abre incidente
em `workspace_notifications` acima de 20% de falha com pelo menos 10 entregas. O grant para `anon` que sobrava
foi revogado em `20261207340000_db35_revoga_anon_check_webhook_delivery_health.sql:12`.

Verificacao desta sessao: rodados localmente `check:edge-request-id`, `check:aschild-nesting`,
`check:route-error-element`, `check:route-ref-usage`, `check:docs-consistency` -> passam; `check:client-logging`
-> passou depois de corrigir `src/pages/QAPage.tsx` (era a unica tela sem log).
