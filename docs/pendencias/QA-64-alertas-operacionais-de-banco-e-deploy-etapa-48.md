# QA-64 — Alertas operacionais de banco e deploy (Etapa 48)

- Origem: N. Observabilidade e alertas (Testes, CI e infraestrutura)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: um cron de verba ou de aprovação pode parar por dias sem ninguém saber.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

as regras, o teste de disparo e o runbook por alerta.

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


---

## Fechamento (auditoria 2026-12-24)

A ficha dizia "NAO IMPLEMENTADO", mas **os alertas existem e estão provados**:
`supabase/migrations/20261216230000_plc35_alertas_operacionais.sql` (138 linhas) cria
`check_rls_denials()` (a cada 15 min) e `check_cron_jobs_failing()` (a cada hora, minuto 7), com
`cron.schedule` condicional a `pg_cron` presente. `scripts/qa/simular-plc35-alertas-operacionais.py`
(176 linhas) prova os dois disparando num Postgres descartável, inclusive a **não-duplicação** do
aviso dentro da janela. A migration está autorizada no ledger de aplicação
(`scripts/db/apply-sicoob-migrations.mjs:504`).

### O que faltava e foi feito: runbook por alerta

A ficha pede "o runbook por alerta". O de RLS existia (`RLS_INCIDENT.md`); o de **cron falhando não
existia** — justamente o que a ficha descreve como risco de negócio ("um cron de verba ou de
aprovação pode parar por dias sem ninguém saber").

Criado `docs/RUNBOOKS/CRON_FALHANDO.md`: urgência por tipo de job (verba = P0, limpeza = P2), como
ler o `return_message` real, se o job ainda existe, tabela de causa por mensagem, como testar o
comando sem esperar a próxima hora, e — o passo que fecha o caso — **recuperar o período perdido** em
vez de deixar o dia em branco. Inclui §7: quando o próprio monitor quebra, ninguém é avisado de nada.

`RLS_INCIDENT.md` agora aponta para ele.

### O que NÃO foi verificado

Não consegui consultar `cron.job` em produção: não há `SUPABASE_ACCESS_TOKEN` nem `SUPABASE_DB_URL`
nesta sessão, e os MCPs Supabase configurados são remotos (claude.ai) sem credencial local. Portanto
**não está provado que os dois jobs estão agendados no banco de produção** — só que a migration que
os agenda está autorizada no ledger e que as funções disparam no simulador.

Verificação, quando houver acesso: `SELECT jobname, schedule, active FROM cron.job;` deve devolver
`sicoob-rls-denial-health` (`*/15 * * * *`) e `sicoob-cron-job-health` (`7 * * * *`), ambos `active`.
