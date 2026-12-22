# PLC-35 — Alertas operacionais inexistentes

- Origem: D. Observabilidade e segurança de borda (Planos de melhorias e correções)
- Status auditoria: IMPLEMENTADO | Prioridade: P1 | Esforco: M
- Impacto no negocio: falhas de rotina, de segurança ou de função só são descobertas quando um usuário reclama.

## Estado real conferido

IMPLEMENTADO.

Canal único: `workspace_notifications`, com dedupe por `metadata->>'incident_key'` e destinatário
`user_roles.role = 'admin'`. Cada regra é uma função SQL agendada por `pg_cron` e tem simulador próprio
em `scripts/qa/`, rodado no job `transacoes` de `.github/workflows/sicoob-ci.yml`.

| Regra | Função | Gatilho | Piso | Agendamento |
|---|---|---|---|---|
| Entrega de webhook falhando (QA-63) | `check_webhook_delivery_health()` | > 20% de falhas em `get_webhook_delivery_summary(15)` | 10 entregas | `sicoob-webhook-health` |
| Portal fora do ar (EDG-45) | monitor de disponibilidade | health check do portal | 1 falha | `20261207260000` |
| Pico de erro de consulta (QA-62) | `error-monitor` (edge) | erros dos últimos 5 min | — | `sicoob-error-monitor`, `*/10` |
| Negação de RLS em volume | `check_rls_denials()` | `rls_denial_log` por tabela, 15 min | 25 | `sicoob-rls-denial-health`, `*/15` |
| Rotina agendada falhando | `check_cron_jobs_failing()` | `cron.job_run_detail`s com `failed` em 1 h | 2 | `sicoob-cron-job-health`, `7 * * * *` |
| Consulta recusada sem log | `check_query_denials()` | `pg_stat_statements`: `failed to <verbo> <schema>.<tabela>` com RLS/permissão, 15 min | 10 chamadas | `sicoob-query-denial-health`, `*/15` |

## O que faltava (e foi fechado agora)

As quatro primeiras regras já existiam, mas `check_rls_denials()` só enxerga o que passa pela RPC
`log_rls_denial`, chamada manualmente em `useOrders` e `useDiscountApproval`. Hook novo ou edge que esquece
de chamar o logger nega em silêncio: o painel `/admin/seguranca` mostra "nenhuma negação" como se o RLS
estivesse limpo. `check_query_denials()` cobre esse furo lendo o próprio `pg_stat_statements` (PostgREST
grava `failed to select public.x: ... row-level security` no ERROR), sem depender de ninguém instrumentar
o cliente. Sem a extensão, devolve `indisponivel` e não quebra.

## Camadas afetadas

- `supabase/migrations/20261216230000_plc35_alertas_operacionais.sql` (base)
- `supabase/migrations/20261223120000_plc35_alerta_hook_silencioso.sql` (regra nova)
- `scripts/qa/simular-plc35-alertas-operacionais.py` e `scripts/qa/simular-plc35-consulta-negada.py`
- `.github/workflows/sicoob-ci.yml` (job `transacoes`)

## Regras de negocio

- Alerta nunca depende de alguém abrir tela; vive no banco e no cron.
- Piso de amostra obrigatório: um erro isolado não acorda o admin.
- Dedupe por `incident_key` na mesma janela: um incidente = um aviso.

## Critério de aceite

- Cada regra tem canal definido (`workspace_notifications`, admin) e simulador que prova disparo,
  piso e dedupe. ✅ (8 verificações no simulador novo, 6 no antigo)

## Estado final

- IMPLEMENTADO no repositório. Pendente só a aplicação da migration em produção (regra 8).
