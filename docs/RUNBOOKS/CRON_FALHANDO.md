# Runbook — alerta `cron_job_failing:<job>`

Disparado por `public.check_cron_jobs_failing()` (PLC-35), a cada hora ao minuto 7.
A notificação chega em `workspace_notifications` para todo usuário com papel `admin`,
com `metadata->>'incident_key' = 'cron_job_failing:<job>'`.

**Regra do alerta:** o mesmo job só repete aviso depois de 1 hora. Dois avisos seguidos
significam duas horas quebradas, não dois cliques.

## 1. Entenda a urgência pela função do job

| Tipo de job | Se parar por 1 dia | Prioridade |
| --- | --- | --- |
| Verba, aprovação, fechamento de orçamento | pedido não aprova, comercial para | **P0 — hoje** |
| Envio de notificação, push, e-mail | cliente não é avisado | P1 — hoje |
| Limpeza, snapshot, sincronização de catálogo | dado desatualizado, nada bloqueia | P2 — esta semana |
| Métrica, relatório, inventário | perde histórico do período | P2 — recupere o período |

Não trate tudo igual. Cron de verba parado é receita parada; cron de snapshot parado é dado velho.

## 2. Ver o erro real

O alerta já traz o `return_message` truncado em 300 caracteres. Para o texto completo:

```sql
SELECT jobname, status, start_time, return_message
  FROM cron.job_run_details
 WHERE status = 'failed'
   AND jobname = '<job>'
 ORDER BY start_time DESC
 LIMIT 10;
```

`return_message` vem do próprio Postgres: `statement timeout`, `deadlock detected`,
`permission denied`, `relation ... does not exist` são os quatro casos comuns.

## 3. O job ainda existe?

```sql
SELECT jobid, jobname, schedule, active, command FROM cron.job WHERE jobname = '<job>';
```

| Resultado | Significado | Ação |
| --- | --- | --- |
| Linha com `active = true` | existe e está agendado | erro está no comando — vá para §4 |
| Linha com `active = false` | alguém desligou de propósito ou o breaker desligou | confirme o motivo antes de religar |
| Nenhuma linha | job removido mas `job_run_details` ainda tem histórico | alerta é fóssil — recrie o job ou ignore |

## 4. Diagnosticar o erro

| `return_message` | Causa provável | Ação |
| --- | --- | --- |
| `statement timeout` | o job passou a processar mais dado que o timeout permite | reduza o lote (processar 1000 em vez de tudo) — nunca aumente o timeout sem medir |
| `deadlock detected` | outro processo disputa a mesma tabela | rode o job em horário diferente do concorrente |
| `permission denied for ...` | migration revogou ou o dono da função mudou | corrija com migration nova; não dê GRANT pelo painel |
| `relation ... does not exist` | migration renomeou ou removeu a tabela que a função lê | a função precisa acompanhar o schema — é bug de migration, não de cron |

**Teste o comando sozinho, sem esperar a próxima hora:**

```sql
SELECT <comando do cron.job.command>;
```

Se falha aqui, falha sempre — e você vê o erro na hora, em vez de descobrir por notificação.

## 5. Corrigir

1. **Nunca edite a função pelo painel do Supabase.** A `main` tem branch protection e o ledger
   acusa drift (`scripts/db/check-migration-ledger-drift.mjs`).
2. Corrija por migration nova, com a validação `actionlint`/`check-migration-safety` que o CI exige.
3. Rode o comando do §4 de novo, antes de dar o job por resolvido.
4. Se o job ficou parado, **recupere o período perdido** rodando o comando com o intervalo
   retroativo — não deixe o dia em branco.

## 6. Fechar

O alerta é silencioso por construção: ele não "resolve" sozinho. Ele para de aparecer quando o job
volta a rodar sem falhar por 1 hora. Antes de considerar encerrado:

```sql
SELECT jobname, count(*) FILTER (WHERE status = 'failed') AS falhas,
       count(*) FILTER (WHERE status = 'succeeded') AS sucessos
  FROM cron.job_run_details
 WHERE jobname = '<job>' AND start_time > now() - interval '2 hours'
 GROUP BY jobname;
```

`falhas = 0` e `sucessos > 0` nas últimas duas execuções: encerrado.

## 7. Quando o alerta em si quebra

Se `check_cron_jobs_failing()` deixar de rodar (ela própria é um job: `sicoob-cron-job-health`,
a cada hora no minuto 7), ninguém é avisado de nada — inclusive dessa falha.

```sql
SELECT * FROM cron.job_run_details
 WHERE jobname = 'sicoob-cron-job-health' ORDER BY start_time DESC LIMIT 5;
```

Vazio ou `failed` = monitoramento cego. Trate como P0: é a perda da observabilidade inteira.

Ver também `RLS_INCIDENT.md` (o outro alerta do PLC-35), `MIGRATIONS.md` e `CI_VERMELHA.md`.
<<<<<<< HEAD

> Runbook relacionado: `PARTITION_MAINTENANCE.md`.
=======
>>>>>>> f3d66b3a5 (feat(resgate): recupera trabalho t087 e completa libs da UI)
