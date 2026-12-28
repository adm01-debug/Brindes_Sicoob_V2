# DB-41 — Política de retenção de dados incompleta

- Origem: Cron/jobs (Banco e migrations)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: M
- Impacto no negocio: custo de banco crescente, consultas lentas com o tempo e retenção de dado pessoal (logins, IPs) além do necessário pela LGPD.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

a função de expurgo em lotes e os jobs por tabela, com a política documentada.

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

## Execucao (DB-41 fechada)

Antes: so `ai_insights_cache` (DB-37) e `workspace_notifications` tinham job de expurgo.
`telemetry_events` (47,9 MB) e `query_telemetry` (43,7 MB) cresciam desde o primeiro dia,
junto de `login_attempts`, `rls_denial_log`, `bot_detection_log` e `public_token_failures`.

Migration `supabase/migrations/20261227100000_db41_expurgo_em_lotes_das_tabelas_de_telemetria.sql`:

| Peca | O que faz |
| --- | --- |
| `purge_expired_rows(p_tabela, p_retencao, p_lote)` | apaga por `created_at` em lotes de `p_lote` ate zerar; devolve o total. `SECURITY DEFINER` com `search_path` fixo, `EXECUTE` revogado de PUBLIC/anon/authenticated |
| Allowlist fechada | 6 tabelas; nome fora da lista levanta `22023` — nao ha SQL dinamico com nome vindo de fora |
| Validacoes | retencao < 1 dia e lote < 1 recusados com `22023` |
| 6 jobs | `db41-expurgo-*`, 03:13 a 04:03 (madrugada), retencao 90 dias; `login_attempts` 180 dias (rastro de seguranca) |

**Medido em Postgres 17 descartavel** (`pg-descartavel`, banco apagado no fim):

| Caso | Resultado |
| --- | --- |
| 20.000 linhas em `telemetry_events`, 99 delas com menos de 90 dias | `APAGOU 19911`; restaram **99** |
| tabela fora da allowlist | `RECUSOU: Tabela fora da allowlist de expurgo: clientes_sigilosos` |
| retencao de 1 hora | `RECUSOU: Retencao invalida: 01:00:00` |
| lote 0 | `RECUSOU: Tamanho de lote invalido: 0` |
| bloco de agenda com `cron` simulado | 6 jobs com tabela e retencao corretas; 2a execucao nao duplica (continua 6) |

Nao verificado: execucao real do `pg_cron` — a imagem descartavel de Postgres 17 nao traz a
extensao. O agendamento foi validado com `cron.schedule`/`cron.unschedule` simulados com a
mesma assinatura.

Fora do escopo, de proposito: `notification_logs` (lida por tela de historico) e
`audit_logs`/`crm_*` (trilha de auditoria) — dependem da decisao de negocio da SIC-101.
