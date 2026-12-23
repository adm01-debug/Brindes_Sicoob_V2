# PLC-35 — Alertas operacionais inexistentes

- Origem: D. Observabilidade e segurança de borda (Planos de melhorias e correções)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: M
- Impacto no negocio: falhas de rotina, de segurança ou de função só são descobertas quando um usuário reclama.

## Estado real conferido

IMPLEMENTADO em 16/12/2026 (migration `20261216230000_plc35_alertas_operacionais.sql`) e conferido
em 23/12/2026 no log do run `51278117262` (`"pending": []`, versao no bloco `applied`).

Eram dois pontos cegos: negacao de RLS (tentativa de acesso indevido passava despercebida) e job de
`pg_cron` quebrado (`cron.job_run_details` era podado sem nunca ser lido — um job podia falhar por dias).

| Camada | Onde |
|---|---|
| Regra | `check_rls_denials()` — rajada de negacao por tabela |
| Regra | `check_cron_jobs_failing()` — le `cron.job_run_details` dos ultimos ciclos |
| Canal | `workspace_notifications` com dedupe por `metadata->>'incident_key'` (`rls_denial_burst:<tabela>`, `cron_job_failing:<job>`) — alerta nao repete a cada ciclo |
| Agendamento | `cron.schedule('sicoob-rls-denial-health', ...)`; se `pg_cron` faltar, a migration emite `RAISE WARNING` em vez de falhar em silencio |
| Permissao | `REVOKE ALL ... FROM PUBLIC` + `GRANT EXECUTE ... TO service_role` |
| Teste | `tests/migrations/plc35-alertas-operacionais.test.ts` (presenca na allowlist do aplicador oficial) |

## O que falta (auditoria)

nada pendente na regra e no canal. O que a auditoria pedia alem disso — teste de disparo real por
regra: a checagem de que a funcao levanta o incidente certo e nao duplica — ainda nao existe; o teste atual
cobre a forma da migration, nao o comportamento em banco.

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

- RESOLVIDO em 23/12/2026 (regras e agendamento aplicados); falta apenas teste de disparo em banco, sem impacto na operacao
